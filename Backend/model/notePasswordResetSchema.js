import mongoose from "mongoose";

const notePasswordResetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    noteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Note",
      required: true,
    },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

notePasswordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const NotePasswordReset =
  mongoose.models.NotePasswordReset ||
  mongoose.model("NotePasswordReset", notePasswordResetSchema);

export default NotePasswordReset;
