import { Router } from "express";
import mongoose from "mongoose";
import { FamilyMember } from "../models/FamilyMember.js";
import { Disease } from "../models/Disease.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("patient", "admin"));

function parseConditions(input) {
  const values = Array.isArray(input) ? input : String(input || "").split(",");
  return [...new Set(values.map((item) => String(item).trim()).filter(Boolean))].slice(0, 10);
}

async function diseaseIdsFor(names) {
  const ids = [];
  for (const name of names) {
    if (name.length > 80) throw new ApiError(400, "Each medical condition must be 80 characters or fewer.");
    const normalizedName = name.toLowerCase();
    const disease = await Disease.findOneAndUpdate(
      { normalizedName },
      { $setOnInsert: { name, normalizedName } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    ids.push(disease._id);
  }
  return ids;
}

function toFamilyMember(member) {
  return {
    id: member._id,
    name: member.name,
    relation: member.relation,
    dateOfBirth: member.dateOfBirth,
    bloodGroup: member.bloodGroup,
    conditions: (member.conditions || []).map((disease) => disease?.name).filter(Boolean),
    createdAt: member.createdAt,
  };
}

router.get("/", asyncHandler(async (req, res) => {
  const members = await FamilyMember.find({ owner: req.user._id }).populate("conditions", "name").sort({ createdAt: -1 });
  res.json({ success: true, data: { members: members.map(toFamilyMember) } });
}));

router.post("/", asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const relation = String(req.body.relation || "").trim();
  const dateOfBirth = new Date(req.body.dateOfBirth);
  const bloodGroup = String(req.body.bloodGroup || "Unknown");
  if (name.length < 2 || name.length > 80) throw new ApiError(400, "Enter a name between 2 and 80 characters.");
  if (!relation || relation.length > 40) throw new ApiError(400, "Choose a relationship.");
  if (Number.isNaN(dateOfBirth.getTime()) || dateOfBirth > new Date()) throw new ApiError(400, "Enter a valid date of birth that is not in the future.");
  const allowedBloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown", ""];
  if (!allowedBloodGroups.includes(bloodGroup)) throw new ApiError(400, "Choose a valid blood group.");
  const conditions = await diseaseIdsFor(parseConditions(req.body.conditions));
  const member = await FamilyMember.create({ owner: req.user._id, name, relation, dateOfBirth, bloodGroup: bloodGroup || "Unknown", conditions });
  await member.populate("conditions", "name");
  res.status(201).json({ success: true, message: "Family member saved to MongoDB.", data: { member: toFamilyMember(member) } });
}));

router.patch("/:id", asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid family member ID.");
  const member = await FamilyMember.findOne({ _id: req.params.id, owner: req.user._id });
  if (!member) throw new ApiError(404, "Family member not found.");

  if (req.body.name !== undefined) member.name = String(req.body.name).trim();
  if (req.body.relation !== undefined) member.relation = String(req.body.relation).trim();
  if (req.body.dateOfBirth !== undefined) member.dateOfBirth = new Date(req.body.dateOfBirth);
  if (req.body.bloodGroup !== undefined) member.bloodGroup = req.body.bloodGroup || "Unknown";
  if (req.body.conditions !== undefined) member.conditions = await diseaseIdsFor(parseConditions(req.body.conditions));
  await member.save();
  await member.populate("conditions", "name");
  res.json({ success: true, message: "Family member updated.", data: { member: toFamilyMember(member) } });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid family member ID.");
  const member = await FamilyMember.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!member) throw new ApiError(404, "Family member not found.");
  res.json({ success: true, message: "Family member removed." });
}));

export default router;
