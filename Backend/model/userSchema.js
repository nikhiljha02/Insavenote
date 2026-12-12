import mongoose from "mongoose";

const groupSchema = new mongoose.Schema(
  {
    k: { type: String, required: true, trim: true, maxlength: 80 },
    c: { type: String, required: true, maxlength: 32 },
    r: { type: String, required: true, enum: ["dash", "solid", "half"] },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    picture: { type: String, default: "", maxlength: 2048 },
    groups: { type: [groupSchema], default: [] },
  },
  { timestamps: true },
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
