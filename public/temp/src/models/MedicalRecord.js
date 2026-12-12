import mongoose from "mongoose";

const medicalRecordSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, trim: true, maxlength: 120, default: "" },
    originalName: { type: String, required: true, trim: true, maxlength: 180 },
    storedName: { type: String, required: true, unique: true, select: false },
    mimeType: { type: String, required: true, enum: ["application/pdf", "image/jpeg", "image/png"] },
    size: { type: Number, required: true, min: 1 },
  },
  { timestamps: true }
);

export const MedicalRecord = mongoose.model("MedicalRecord", medicalRecordSchema);
