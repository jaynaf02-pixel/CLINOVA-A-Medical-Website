import "../public/temp/src/config/env.js";
import connectDB from "../public/temp/src/db/db.js";
import { User } from "../public/temp/src/models/User.js";
import { hashPassword } from "../public/temp/src/utils/password.js";

const fullName = String(process.env.ADMIN_NAME || "Clinova Administrator").trim();
const phone = String(process.env.ADMIN_PHONE || "").trim().replace(/[\s()-]/g, "");
const password = String(process.env.ADMIN_PASSWORD || "");

if (!/^\+?[0-9]{8,15}$/.test(phone) || password.length < 12) {
  console.error("Set ADMIN_PHONE (8-15 digits) and ADMIN_PASSWORD (at least 12 characters) in public/temp/.env before running npm run create-admin.");
  process.exit(1);
}

try {
  await connectDB();
  const passwordHash = await hashPassword(password);
  await User.findOneAndUpdate(
    { phone },
    { $set: { fullName, passwordHash, role: "admin", approvalStatus: "approved" } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log("Clinova administrator is ready. Remove ADMIN_PASSWORD from the environment after setup if it is no longer needed.");
} catch (error) {
  console.error("Could not create administrator:", error.message);
  process.exitCode = 1;
} finally {
  const mongoose = await import("mongoose");
  await mongoose.default.disconnect();
}
