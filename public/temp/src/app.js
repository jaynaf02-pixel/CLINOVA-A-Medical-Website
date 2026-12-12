import "./config/env.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { resolve } from "node:path";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import apiRoutes from "./routes/index.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();
const currentDirectory = fileURLToPath(new URL(".", import.meta.url));
const projectRoot = resolve(currentDirectory, "../../..");
const frontendDirectory = resolve(projectRoot, "frontend");

const configuredOrigins = (process.env.CORS_ORIGIN || "http://localhost:8000,http://127.0.0.1:8000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => {
    try {
      return new URL(origin).origin;
    } catch {
      throw new Error(`Invalid origin in CORS_ORIGIN: ${origin}`);
    }
  });

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || configuredOrigins.includes(origin)) return callback(null, true);
    const error = new Error("This origin is not allowed by Clinova CORS settings.");
    error.status = 403;
    return callback(error);
  },
  credentials: true,
}));
app.use(express.json({ limit: "30kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.json({
    success: true,
    service: "Clinova API",
    databaseConnected: mongoose.connection.readyState === 1,
    configured: {
      mongodb: Boolean(process.env.MONGODB_URL),
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
    },
  });
});

app.use("/api", apiRoutes);
// Serve the vanilla HTML/CSS/JS frontend from the same origin as the API.
// Private medical-record files are stored outside this directory and are never static assets.
app.use(express.static(frontendDirectory, { extensions: ["html"] }));
app.get("/", (req, res) => res.sendFile(resolve(frontendDirectory, "index.html")));
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
