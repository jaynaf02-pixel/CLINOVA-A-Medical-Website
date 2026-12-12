import { Router } from "express";
import mongoose from "mongoose";
import { DoctorProfile } from "../models/DoctorProfile.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

function doctorDto(profile) {
  return {
    id: profile._id,
    userId: profile.user?._id,
    fullName: profile.user?.fullName || "Clinova doctor",
    specialization: profile.specialization,
    qualification: profile.qualification,
    experienceYears: profile.experienceYears,
    bio: profile.bio,
    consultationFee: profile.consultationFee,
    clinicName: profile.clinicName,
    languages: profile.languages,
    isVerified: profile.isVerified,
  };
}

router.get("/", asyncHandler(async (req, res) => {
  const profiles = await DoctorProfile.find({ isVerified: true })
    .populate({ path: "user", select: "fullName approvalStatus", match: { approvalStatus: "approved" } })
    .sort({ specialization: 1, createdAt: -1 });
  res.json({ success: true, data: { doctors: profiles.filter((profile) => profile.user).map(doctorDto) } });
}));

router.get("/my-profile", requireAuth, requireRole("doctor"), asyncHandler(async (req, res) => {
  const profile = await DoctorProfile.findOne({ user: req.user._id }).populate("user", "fullName");
  res.json({ success: true, data: { profile: profile ? doctorDto(profile) : null } });
}));

router.post("/profile", requireAuth, requireRole("doctor"), asyncHandler(async (req, res) => {
  const specialization = String(req.body.specialization || "").trim();
  const qualification = String(req.body.qualification || "").trim();
  const experienceYears = Number(req.body.experienceYears);
  if (!specialization || specialization.length > 100) throw new ApiError(400, "Enter your medical specialization.");
  if (!qualification || qualification.length > 160) throw new ApiError(400, "Enter your qualification.");
  if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 70) throw new ApiError(400, "Enter a valid number of experience years.");

  const fields = {
    specialization,
    qualification,
    experienceYears,
    bio: String(req.body.bio || "").trim().slice(0, 1000),
    clinicName: String(req.body.clinicName || "").trim().slice(0, 120),
    consultationFee: Math.max(0, Number(req.body.consultationFee) || 0),
    languages: (Array.isArray(req.body.languages) ? req.body.languages : String(req.body.languages || "").split(","))
      .map((item) => String(item).trim()).filter(Boolean).slice(0, 10),
    // Any material edit returns the profile to the verification queue.
    isVerified: false,
  };
  const profile = await DoctorProfile.findOneAndUpdate(
    { user: req.user._id },
    { $set: fields, $setOnInsert: { user: req.user._id } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  ).populate("user", "fullName");
  res.status(201).json({ success: true, message: "Doctor profile saved and submitted for verification.", data: { profile: doctorDto(profile) } });
}));

// Admin endpoints are used by a seeded administrator account; public registration cannot create admins.
router.get("/admin/pending", requireAuth, requireRole("admin"), asyncHandler(async (req, res) => {
  const doctors = await DoctorProfile.find({ isVerified: false }).populate({
    path: "user",
    select: "fullName phone approvalStatus",
    match: { approvalStatus: { $ne: "rejected" } },
  });
  res.json({ success: true, data: { doctors: doctors.filter((profile) => profile.user).map((profile) => ({ ...doctorDto(profile), phone: profile.user.phone, approvalStatus: profile.user.approvalStatus })) } });
}));

router.patch("/admin/:id/verify", requireAuth, requireRole("admin"), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid doctor profile ID.");
  const profile = await DoctorProfile.findById(req.params.id);
  if (!profile) throw new ApiError(404, "Doctor profile not found.");
  const approve = req.body.approved === true;
  profile.isVerified = approve;
  await profile.save();
  await User.findByIdAndUpdate(profile.user, { approvalStatus: approve ? "approved" : "rejected" });
  await profile.populate("user", "fullName");
  res.json({ success: true, message: approve ? "Doctor profile verified." : "Doctor profile rejected.", data: { profile: doctorDto(profile) } });
}));

export default router;
