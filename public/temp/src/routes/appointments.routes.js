import { Router } from "express";
import mongoose from "mongoose";
import { Appointment } from "../models/Appointment.js";
import { DoctorProfile } from "../models/DoctorProfile.js";
import { FamilyMember } from "../models/FamilyMember.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

function appointmentDto(item) {
  return {
    id: item._id,
    patientName: item.patientNameSnapshot,
    familyMember: item.familyMember ? { id: item.familyMember._id, name: item.familyMember.name } : null,
    doctor: item.doctor ? {
      id: item.doctor._id,
      fullName: item.doctor.user?.fullName || "Doctor",
      specialization: item.doctor.specialization,
      clinicName: item.doctor.clinicName,
    } : null,
    scheduledAt: item.scheduledAt,
    reason: item.reason,
    status: item.status,
    createdAt: item.createdAt,
  };
}

router.get("/", asyncHandler(async (req, res) => {
  let query = {};
  if (req.user.role === "patient") query.patient = req.user._id;
  else if (req.user.role === "doctor") {
    if (req.user.approvalStatus !== "approved") throw new ApiError(403, "Your doctor account is awaiting approval.");
    const profile = await DoctorProfile.findOne({ user: req.user._id });
    if (!profile) return res.json({ success: true, data: { appointments: [] } });
    query.doctor = profile._id;
  } else if (req.user.role !== "admin") throw new ApiError(403, "You do not have permission to view appointments.");

  const appointments = await Appointment.find(query)
    .populate("familyMember", "name")
    .populate({ path: "doctor", populate: { path: "user", select: "fullName" } })
    .sort({ scheduledAt: 1 });
  res.json({ success: true, data: { appointments: appointments.map(appointmentDto) } });
}));

router.post("/", requireRole("patient"), asyncHandler(async (req, res) => {
  const { doctorId, familyMemberId, scheduledAt, reason } = req.body;
  if (!mongoose.isValidObjectId(doctorId)) throw new ApiError(400, "Choose a valid doctor.");
  const date = new Date(scheduledAt);
  if (Number.isNaN(date.getTime()) || date <= new Date()) throw new ApiError(400, "Choose a future appointment date and time.");

  const doctor = await DoctorProfile.findOne({ _id: doctorId, isVerified: true }).populate({ path: "user", match: { approvalStatus: "approved" }, select: "fullName" });
  if (!doctor?.user) throw new ApiError(404, "The selected doctor is not available for booking.");

  let familyMember = null;
  let patientNameSnapshot = req.user.fullName;
  if (familyMemberId) {
    if (!mongoose.isValidObjectId(familyMemberId)) throw new ApiError(400, "Invalid family member selection.");
    familyMember = await FamilyMember.findOne({ _id: familyMemberId, owner: req.user._id });
    if (!familyMember) throw new ApiError(404, "Family member not found in your account.");
    patientNameSnapshot = familyMember.name;
  }

  const conflicting = await Appointment.findOne({
    doctor: doctor._id,
    scheduledAt: date,
    status: { $in: ["requested", "confirmed"] },
  });
  if (conflicting) throw new ApiError(409, "That exact appointment time is already requested. Please choose another time.");

  const appointment = await Appointment.create({
    patient: req.user._id,
    familyMember: familyMember?._id || null,
    patientNameSnapshot,
    doctor: doctor._id,
    scheduledAt: date,
    reason: String(reason || "").trim().slice(0, 500),
    status: "requested",
  });
  await appointment.populate([
    { path: "familyMember", select: "name" },
    { path: "doctor", populate: { path: "user", select: "fullName" } },
  ]);
  res.status(201).json({ success: true, message: "Appointment request submitted. It is awaiting the doctor's confirmation.", data: { appointment: appointmentDto(appointment) } });
}));

router.patch("/:id/status", asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid appointment ID.");
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) throw new ApiError(404, "Appointment not found.");

  const nextStatus = String(req.body.status || "");
  if (req.user.role === "patient") {
    if (String(appointment.patient) !== String(req.user._id)) throw new ApiError(403, "You cannot change this appointment.");
    if (nextStatus !== "cancelled" || !["requested", "confirmed"].includes(appointment.status)) {
      throw new ApiError(400, "Patients can cancel requested or confirmed appointments only.");
    }
  } else if (req.user.role === "doctor") {
    if (req.user.approvalStatus !== "approved") throw new ApiError(403, "Your doctor account is awaiting approval.");
    const profile = await DoctorProfile.findOne({ user: req.user._id });
    if (!profile || String(appointment.doctor) !== String(profile._id)) throw new ApiError(403, "This appointment does not belong to your doctor profile.");
    const allowedTransition = appointment.status === "requested"
      ? ["confirmed", "rejected"].includes(nextStatus)
      : appointment.status === "confirmed" && nextStatus === "completed";
    if (!allowedTransition) throw new ApiError(400, "Doctors can confirm or reject requested appointments, and complete confirmed appointments.");
  } else if (req.user.role === "admin") {
    // Administrators may cancel active requests, but cannot impersonate a patient
    // or doctor by confirming, rejecting, or completing a clinical appointment.
    if (nextStatus !== "cancelled" || !["requested", "confirmed"].includes(appointment.status)) {
      throw new ApiError(400, "Administrators can cancel requested or confirmed appointments only.");
    }
  } else {
    throw new ApiError(403, "You do not have permission to change appointments.");
  }

  appointment.status = nextStatus;
  await appointment.save();
  await appointment.populate([
    { path: "familyMember", select: "name" },
    { path: "doctor", populate: { path: "user", select: "fullName" } },
  ]);
  res.json({ success: true, message: `Appointment ${nextStatus} successfully.`, data: { appointment: appointmentDto(appointment) } });
}));

export default router;
