import mongoose from "mongoose";

const paperColors = Array.from({ length: 10 }, (_, index) => `paper-${index + 1}`);

const noteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientKey: { type: String, default: null },
    // Note text is AES-256-GCM encrypted by database/noteCrypto.js before save.
    note: { type: String, required: true, maxlength: 30000 },
    title: { type: String, default: "", trim: true, maxlength: 200 },
    group: { type: String, default: "General", trim: true, maxlength: 80 },
    tags: { type: [String], default: [] },
    pinned: { type: Boolean, default: false },
    label: { type: String, default: "General", trim: true, maxlength: 24 },
    color: { type: String, enum: paperColors, default: "paper-1" },
    locked: { type: Boolean, default: false },
    passwordHash: { type: String, default: null, select: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

noteSchema.index({ userId: 1, createdAt: -1 });
noteSchema.index(
  { userId: 1, clientKey: 1 },
  { unique: true, partialFilterExpression: { clientKey: { $type: "string" } } },
);
noteSchema.index({ deletedAt: 1 }, { expireAfterSeconds: 3600 });

const Note = mongoose.models.Note || mongoose.model("Note", noteSchema);

export default Note;
