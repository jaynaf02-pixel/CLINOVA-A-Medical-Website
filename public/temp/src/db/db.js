import mongoose from "mongoose";
import { DB_NAME } from "../constant.js";

const connectDB = async () => {
  const mongoUrl = process.env.MONGODB_URL;
  if (!mongoUrl) throw new Error("MONGODB_URL is missing from public/temp/.env");

  // dbName is passed as an option so Atlas query parameters are not broken by string concatenation.
  const connection = await mongoose.connect(mongoUrl, {
    dbName: DB_NAME,
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`MongoDB connected to database '${DB_NAME}' on host '${connection.connection.host}'.`);
  return connection;
};

export default connectDB;
