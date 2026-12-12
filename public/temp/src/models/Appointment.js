import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    familyMember: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    patientNameSnapshot: { type: String, required: true, trim: true, maxlength: 80 },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true, index: true },
    scheduledAt: { type: Date, required: true },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["requested", "confirmed", "rejected", "cancelled", "completed"], default: "requested", index: true },
  },
  { timestamps: true }
);

appointmentSchema.index({ doctor: 1, scheduledAt: 1, status: 1 });
appointmentSchema.index({ patient: 1, scheduledAt: -1 });

export const Appointment = mongoose.model("Appointment", appointmentSchema);
