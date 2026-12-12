import "./config/env.js";
import { app } from "./app.js";
import connectDB from "./db/db.js";
import { ensureStorageDirectories } from "./config/storage.js";

const port = Number(process.env.PORT) || 8000;

try {
  await connectDB();
  await ensureStorageDirectories();

  const server = app.listen(port, () => {
    console.log(`Clinova is running at http://localhost:${port}`);
    console.log(`Gemini AI configured: ${Boolean(process.env.GEMINI_API_KEY?.trim())}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Closing Clinova server...`);
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
} catch (error) {
  console.error("Clinova could not start:", error.message);
  process.exitCode = 1;
}
