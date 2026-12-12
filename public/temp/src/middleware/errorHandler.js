import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

export function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "The file is larger than the 5 MB upload limit."
      : error.message;
    return res.status(400).json({ success: false, message });
  }

  let statusCode = Number(error.statusCode || error.status) || 500;
  let message = error.message;
  if (error?.code === 11000) {
    statusCode = 409;
    message = "A record with this value already exists.";
  } else if (error?.name === "ValidationError" || error?.name === "CastError") {
    statusCode = 400;
    message = error.message;
  }
  if (statusCode >= 500) console.error("Clinova API error:", error);

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "An unexpected server error occurred." : message,
    details: error.details || undefined,
  });
}
