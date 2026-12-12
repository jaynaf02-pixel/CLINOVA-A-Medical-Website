import mongoose from "mongoose";

const diseaseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 80 },
    normalizedName: { type: String, required: true, unique: true, lowercase: true, trim: true },
  },
  { timestamps: true }
);


export const Disease = mongoose.model("Disease", diseaseSchema);
