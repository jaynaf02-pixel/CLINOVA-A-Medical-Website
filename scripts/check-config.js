import "../public/temp/src/config/env.js";

const errors = [];
const warnings = [];
const portValue = process.env.PORT || "8000";
const port = Number(portValue);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  errors.push("PORT must be a whole number between 1 and 65535.");
}

const mongoUrl = String(process.env.MONGODB_URL || "").trim();
if (!mongoUrl) {
  errors.push("MONGODB_URL is missing. Set it in public/temp/.env.");
} else {
  try {
    const parsed = new URL(mongoUrl);
    if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol)) {
      errors.push("MONGODB_URL must start with mongodb:// or mongodb+srv://.");
    }
    if (!parsed.hostname) errors.push("MONGODB_URL must include a database host.");
  } catch {
    errors.push("MONGODB_URL is not a valid MongoDB connection URI. The value was not printed.");
  }
}

const corsOrigins = String(process.env.CORS_ORIGIN || "http://localhost:8000,http://127.0.0.1:8000")
  .split(",").map((value) => value.trim()).filter(Boolean);
for (const origin of corsOrigins) {
  try {
    const parsed = new URL(origin);
    if (!["http:", "https:"].includes(parsed.protocol)) errors.push("CORS_ORIGIN entries must use http:// or https://.");
  } catch {
    errors.push("CORS_ORIGIN contains an invalid URL. Check the comma-separated origin list.");
  }
}

if (!String(process.env.GEMINI_API_KEY || "").trim()) {
  warnings.push("GEMINI_API_KEY is empty. The AI assistant will return a setup message until a key is configured.");
}
const model = String(process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();
if (!/^[a-zA-Z0-9._-]{3,100}$/.test(model)) errors.push("GEMINI_MODEL contains unexpected characters.");

if (errors.length) {
  console.error("Clinova configuration check failed:");
  for (const error of errors) console.error(`- ${error}`);
  for (const warning of warnings) console.warn(`Warning: ${warning}`);
  process.exit(1);
}

console.log("Clinova environment configuration is structurally valid.");
console.log(`PORT: ${port}`);
console.log("MONGODB_URL: present (value hidden)");
console.log(`CORS origins: ${corsOrigins.length} configured`);
console.log(`GEMINI_API_KEY: ${String(process.env.GEMINI_API_KEY || "").trim() ? "present (value hidden)" : "not configured"}`);
console.log(`GEMINI_MODEL: ${model}`);
for (const warning of warnings) console.warn(`Warning: ${warning}`);
