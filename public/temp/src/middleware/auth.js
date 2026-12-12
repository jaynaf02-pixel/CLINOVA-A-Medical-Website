import { ApiError } from "../utils/ApiError.js";
import { Session } from "../models/Session.js";
import { hashSessionToken } from "../utils/sessionToken.js";

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.clinova_session;
    if (!token) throw new ApiError(401, "Please log in to continue.");

    const session = await Session.findOne({
      tokenHash: hashSessionToken(token),
      expiresAt: { $gt: new Date() },
    }).populate({ path: "user", select: "fullName phone role approvalStatus" });

    if (!session?.user) throw new ApiError(401, "Your session has expired. Please log in again.");
    if (session.user.approvalStatus === "rejected") throw new ApiError(403, "This account is not approved.");

    req.user = session.user;
    req.sessionDocument = session;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, "You do not have permission to perform this action."));
    }
    next();
  };
}

export function requireApprovedDoctor(req, res, next) {
  if (req.user?.role === "doctor" && req.user.approvalStatus !== "approved") {
    return next(new ApiError(403, "Your doctor account is awaiting approval."));
  }
  next();
}
