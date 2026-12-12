import mongoose from "mongoose";

const familyMemberSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    relation: { type: String, required: true, trim: true, maxlength: 40 },
    dateOfBirth: { type: Date, required: true },
    bloodGroup: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown", ""],
      default: "Unknown",
    },
    // The teammate's screenshot shows conditions as references to a Disease collection.
    conditions: [{ type: mongoose.Schema.Types.ObjectId, ref: "Disease" }],
  },
  { timestamps: true }
);

familyMemberSchema.index({ owner: 1, name: 1 });

export const FamilyMember = mongoose.model("FamilyMember", familyMemberSchema);
