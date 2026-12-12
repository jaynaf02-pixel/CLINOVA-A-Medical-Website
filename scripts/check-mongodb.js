import "../public/temp/src/config/env.js";
import mongoose from "mongoose";
import connectDB from "../public/temp/src/db/db.js";

try {
  const connection = await connectDB();
  console.log(`MongoDB connection check passed. Database '${connection.connection.name}' is reachable.`);
} catch (error) {
  const code = error?.codeName || error?.code || error?.name || "ConnectionError";
  console.error(`MongoDB connection check failed (${code}). Check MONGODB_URL, Atlas network access, database user permissions, or whether your local MongoDB service is running.`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
