import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, unique: true, trim: true },
    // Added because the original visible screenshot did not include a credential field.
    // Never return this field to the browser.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["patient", "doctor", "admin"], default: "patient", required: true },
    approvalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "approved", required: true },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
