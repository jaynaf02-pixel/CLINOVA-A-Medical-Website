import { Router } from "express";
import { User } from "../models/User.js";
import { Session } from "../models/Session.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { createSessionToken, hashSessionToken } from "../utils/sessionToken.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

const router = Router();
const SESSION_DAYS = 7;
const COOKIE_NAME = "clinova_session";
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 8, message: "Too many sign-in attempts. Please wait 15 minutes and try again." });
const registerLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 8, message: "Too many registration attempts from this network. Please try again later." });

function normalizePhone(value) {
  return String(value || "").trim().replace(/[\s()-]/g, "");
}

function publicUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    approvalStatus: user.approvalStatus,
  };
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
}

async function startSession(user, res) {
  const rawToken = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await Session.create({ user: user._id, tokenHash: hashSessionToken(rawToken), expiresAt });
  res.cookie(COOKIE_NAME, rawToken, cookieOptions());
}

router.post("/register", registerLimiter, asyncHandler(async (req, res) => {
  const fullName = String(req.body.fullName || "").trim();
  const phone = normalizePhone(req.body.phone);
  const password = String(req.body.password || "");
  const role = String(req.body.role || "patient").toLowerCase();

  if (fullName.length < 2 || fullName.length > 80) throw new ApiError(400, "Enter a name between 2 and 80 characters.");
  if (!/^\+?[0-9]{8,15}$/.test(phone)) throw new ApiError(400, "Enter a valid phone number with 8 to 15 digits.");
  if (password.length < 8 || password.length > 128) throw new ApiError(400, "Password must contain at least 8 characters.");
  if (!["patient", "doctor"].includes(role)) throw new ApiError(400, "Choose Patient or Doctor. Administrator accounts cannot be self-registered.");

  const existing = await User.findOne({ phone });
  if (existing) throw new ApiError(409, "An account with this phone number already exists.");

  const user = await User.create({
    fullName,
    phone,
    passwordHash: await hashPassword(password),
    role,
    approvalStatus: role === "doctor" ? "pending" : "approved",
  });

  await startSession(user, res);
  res.status(201).json({
    success: true,
    message: role === "doctor"
      ? "Doctor account created. It is awaiting administrator approval. You can prepare your doctor profile meanwhile."
      : "Your Clinova account was created successfully.",
    data: { user: publicUser(user) },
  });
}));

router.post("/login", loginLimiter, asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const password = String(req.body.password || "");
  if (!phone || !password) throw new ApiError(400, "Enter your phone number and password.");

  const user = await User.findOne({ phone }).select("+passwordHash");
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new ApiError(401, "Incorrect phone number or password.");
  }
  if (user.approvalStatus === "rejected") throw new ApiError(403, "This account was not approved. Contact the Clinova administrator.");

  await Session.deleteMany({ user: user._id, expiresAt: { $lte: new Date() } });
  await startSession(user, res);
  res.json({
    success: true,
    message: user.role === "doctor" && user.approvalStatus === "pending"
      ? "Signed in. Your doctor account is awaiting administrator approval."
      : "Welcome back to Clinova.",
    data: { user: publicUser(user) },
  });
}));

router.post("/logout", asyncHandler(async (req, res) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) await Session.deleteOne({ tokenHash: hashSessionToken(token) });
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  res.json({ success: true, message: "You have been logged out." });
}));

router.get("/me", requireAuth, asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: publicUser(req.user) } });
}));

export default router;
