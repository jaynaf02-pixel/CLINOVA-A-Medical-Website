import { Router } from "express";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

const router = Router();
const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 1500;
const MAX_PROVIDER_ATTEMPTS = 3;
const SYSTEM_INSTRUCTION = `You are Clinova's health education assistant. Provide general, plain-language health information only. Do not diagnose, prescribe medicines, recommend changing or stopping medication, or claim to replace a licensed clinician. Encourage users to discuss personal symptoms, test results and treatment decisions with a qualified healthcare professional. If the user describes a possible emergency (for example severe breathing difficulty, chest pain, stroke symptoms, severe bleeding, loss of consciousness or imminent self-harm), tell them to contact local emergency services immediately. The user has been asked not to include names, phone numbers, addresses, identifiers or real patient records. Do not request such identifying details. Be transparent about uncertainty and correct misunderstandings gently.`;

const aiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 10, message: "Too many AI requests. Please wait a minute and try again." });
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

router.post("/chat", requireAuth, aiLimiter, asyncHandler(async (req, res) => {
  if (req.body.consent !== true) throw new ApiError(400, "Please provide consent before sending a message to the AI service.");
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) throw new ApiError(503, "The AI assistant is not configured yet. Add GEMINI_API_KEY to public/temp/.env and restart Clinova.");

  const input = Array.isArray(req.body.messages) ? req.body.messages.slice(-MAX_MESSAGES) : [];
  const contents = input.map((item) => {
    const role = item?.role === "assistant" ? "model" : item?.role;
    const text = String(item?.content || "").trim();
    if (!["user", "model"].includes(role) || !text || text.length > MAX_MESSAGE_LENGTH) return null;
    // Reject obvious personal identifiers; this is a guardrail, not a complete PHI detector.
    const containsEmail = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text);
    const containsLongPhone = /(?:\+?\d[\d\s().-]{8,}\d)/.test(text);
    if (containsEmail || containsLongPhone) throw new ApiError(400, "Please remove email addresses and phone numbers before sending a question.");
    return { role, parts: [{ text }] };
  }).filter(Boolean);

  if (!contents.length || contents[contents.length - 1].role !== "user") {
    throw new ApiError(400, "Enter a health-information question before sending.");
  }

  const model = String(process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();
  if (!/^[a-zA-Z0-9._-]{3,100}$/.test(model)) {
    throw new ApiError(500, "The configured Gemini model name is invalid. Check GEMINI_MODEL in public/temp/.env.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const requestBody = {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents,
    generationConfig: { maxOutputTokens: 1200 },
  };

  let upstream;
  for (let attempt = 0; attempt < MAX_PROVIDER_ATTEMPTS; attempt += 1) {
    try {
      upstream = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      console.error("Gemini API network request failed:", error?.name || "UnknownError");
      throw new ApiError(502, "Clinova could not reach the AI provider. Check your internet connection and try again.");
    }

    if (upstream.status !== 503 || attempt === MAX_PROVIDER_ATTEMPTS - 1) break;

    // Google documents 503 as temporary service overload; retry a small number of times.
    const delayMs = 800 * (2 ** attempt);
    console.warn(`Gemini returned 503. Retrying attempt ${attempt + 2}/${MAX_PROVIDER_ATTEMPTS} after ${delayMs} ms.`);
    await upstream.body?.cancel().catch(() => {});
    await delay(delayMs);
  }

  const result = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    console.error("Gemini API request failed:", {
      status: upstream.status,
      providerStatus: result.error?.status || "Unknown",
      message: result.error?.message || "No error message returned",
    });

    if (upstream.status === 401 || upstream.status === 403) {
      throw new ApiError(502, "The Gemini API key was rejected. Check the key and its API restrictions in Google AI Studio.");
    }
    if (upstream.status === 404) {
      throw new ApiError(502, "The configured Gemini model was not found or is unavailable to this API key. Check GEMINI_MODEL.");
    }
    if (upstream.status === 429) {
      throw new ApiError(429, "The AI service rate limit or quota was reached. Check your Gemini project limits and try again later.");
    }
    if (upstream.status === 503) {
      throw new ApiError(503, "Gemini is temporarily overloaded. Clinova retried the request; please try again shortly.");
    }
    throw new ApiError(502, "The AI provider could not complete the request. Check the backend terminal for details.");
  }

  const reply = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n").trim();
  if (!reply) throw new ApiError(502, "The AI provider returned an empty response. Please try again.");
  res.json({ success: true, message: "AI response generated.", data: { reply, model } });
}));

export default router;
