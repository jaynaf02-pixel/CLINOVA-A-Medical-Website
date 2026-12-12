import "../public/temp/src/config/env.js";

const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
const model = String(process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();

if (!apiKey) {
  console.error("Gemini check skipped: GEMINI_API_KEY is empty in public/temp/.env.");
  process.exit(1);
}
if (!/^[a-zA-Z0-9._-]{3,100}$/.test(model)) {
  console.error("Gemini check failed: GEMINI_MODEL contains unexpected characters.");
  process.exit(1);
}

const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
try {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "Reply with OK only." }] }],
      generationConfig: { maxOutputTokens: 8 },
    }),
    signal: AbortSignal.timeout(25000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const status = response.status;
    if (status === 401 || status === 403) {
      console.error("Gemini check failed: Google rejected the API key or its API restrictions. Create/check the key in Google AI Studio.");
    } else if (status === 404) {
      console.error(`Gemini check failed: model '${model}' was not found or is not available to this API key. Check GEMINI_MODEL.`);
    } else if (status === 429) {
      console.error("Gemini check failed: the API quota or rate limit was reached. Check your Google AI Studio project and billing/quota settings.");
    } else {
      console.error(`Gemini check failed with HTTP ${status}: ${payload.error?.message || "Google returned an error."}`);
    }
    process.exit(1);
  }

  const reply = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
  if (!reply) {
    console.error("Gemini check failed: the API request succeeded but returned no text candidate.");
    process.exit(1);
  }
  console.log(`Gemini API check passed. Model '${model}' accepted a generateContent request.`);
} catch (error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    console.error("Gemini check failed: request timed out after 25 seconds.");
  } else {
    console.error("Gemini check failed: could not reach Google's Generative Language API. Check your internet connection and try again.");
  }
  process.exit(1);
}
