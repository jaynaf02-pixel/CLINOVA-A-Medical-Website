import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { MedicalRecord } from "../models/MedicalRecord.js";
import { MEDICAL_RECORDS_DIR } from "../config/storage.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 1 } });
const allowedMimeTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

function detectFileType(buffer) {
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  return null;
}

function dto(record) {
  return { id: record._id, title: record.title || record.originalName, originalName: record.originalName, mimeType: record.mimeType, size: record.size, createdAt: record.createdAt };
}

router.use(requireAuth, requireRole("patient", "admin"));

router.get("/", asyncHandler(async (req, res) => {
  const records = await MedicalRecord.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: { records: records.map(dto) } });
}));

router.post("/upload", upload.single("record"), asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "Choose a file to upload.");
  if (!allowedMimeTypes.has(req.file.mimetype)) throw new ApiError(400, "Only PDF, JPG and PNG files are allowed.");

  const detectedMime = detectFileType(req.file.buffer);
  if (!detectedMime || detectedMime !== req.file.mimetype) throw new ApiError(400, "The file content does not match its file type. Choose a valid PDF, JPG or PNG file.");

  const extension = detectedMime === "application/pdf" ? ".pdf" : detectedMime === "image/jpeg" ? ".jpg" : ".png";
  const storedName = `${randomUUID()}${extension}`;
  const absolutePath = resolve(MEDICAL_RECORDS_DIR, storedName);
  await writeFile(absolutePath, req.file.buffer, { flag: "wx", mode: 0o600 });

  try {
    const originalName = String(req.file.originalname || `medical-record${extension}`).replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180);
    const record = await MedicalRecord.create({
      owner: req.user._id,
      title: String(req.body.title || "").trim().slice(0, 120),
      originalName,
      storedName,
      mimeType: detectedMime,
      size: req.file.size,
    });
    res.status(201).json({ success: true, message: "Medical record uploaded and saved to Clinova.", data: { record: dto(record) } });
  } catch (error) {
    await unlink(absolutePath).catch(() => {});
    throw error;
  }
}));

router.get("/:id/download", asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid medical record ID.");
  const record = await MedicalRecord.findOne({ _id: req.params.id, owner: req.user._id }).select("+storedName");
  if (!record) throw new ApiError(404, "Medical record not found.");
  const absolutePath = resolve(MEDICAL_RECORDS_DIR, record.storedName);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.download(absolutePath, record.originalName, (error) => {
    if (error && !res.headersSent) res.status(404).json({ success: false, message: "The stored file could not be found." });
  });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid medical record ID.");
  const record = await MedicalRecord.findOne({ _id: req.params.id, owner: req.user._id }).select("+storedName");
  if (!record) throw new ApiError(404, "Medical record not found.");
  try {
    await unlink(resolve(MEDICAL_RECORDS_DIR, record.storedName));
  } catch (error) {
    // A missing file can still be cleaned up from MongoDB; other filesystem
    // failures should keep the metadata so an administrator can investigate.
    if (error.code !== "ENOENT") throw error;
  }
  await record.deleteOne();
  res.json({ success: true, message: "Medical record deleted." });
}));

export default router;
