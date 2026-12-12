import mongoose from "mongoose";

// The teammate's screenshot only exposed the DoctorProfile collection heading and id.
// The remaining fields below are an explicit working design for directory/booking features.
const doctorProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    specialization: { type: String, required: true, trim: true, maxlength: 100 },
    qualification: { type: String, required: true, trim: true, maxlength: 160 },
    experienceYears: { type: Number, required: true, min: 0, max: 70 },
    bio: { type: String, trim: true, maxlength: 1000, default: "" },
    consultationFee: { type: Number, min: 0, default: 0 },
    clinicName: { type: String, trim: true, maxlength: 120, default: "" },
    languages: [{ type: String, trim: true, maxlength: 40 }],
    isVerified: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

doctorProfileSchema.index({ specialization: 1, isVerified: 1 });

export const DoctorProfile = mongoose.model("DoctorProfile", doctorProfileSchema);
