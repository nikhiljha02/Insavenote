import { Router } from "express";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { Resend } from "resend";
import authenticateToken from "../middleware/authCheck.js";
import {
  createNoteDeleteGrant,
  hasNoteDeleteGrant,
} from "../middleware/noteDeleteGrant.js";
import {
  noteSchema,
  noteEntrySchema,
  notePasswordSchema,
  resetPasswordSchema,
  noteStateSchema,
} from "../middleware/zodLayer.js";
import Note from "../model/noteSchema.js";
import NotePasswordReset from "../model/notePasswordResetSchema.js";
import User from "../model/userSchema.js";
import { decryptNote, encryptNote } from "../database/noteCrypto.js";

const router = Router();
const paperColors = Array.from(
  { length: 10 },
  (_, index) => `paper-${index + 1}`,
);
const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

function randomPaperColor() {
  return paperColors[Math.floor(Math.random() * paperColors.length)];
}

function publicNote(note, { includeText = true } = {}) {
  return {
    id: String(note._id),
    note: includeText ? decryptNote(note.note) : "",
    label: String(note.label || "General").trim() || "General",
    color: note.color,
    locked: Boolean(note.locked),
  };
}

function validationMessage(result) {
  return result.error.issues[0]?.message || "Invalid request";
}

function stateNote(note) {
  const body = note.locked ? "" : decryptNote(note.note);
  return {
    id: String(note._id),
    clientKey: note.clientKey || null,
    g: note.group || note.label || "General",
    title: note.title || "",
    body,
    tags: note.tags || [],
    pinned: Boolean(note.pinned),
    locked: Boolean(note.locked),
    t: note.updatedAt ? new Date(note.updatedAt).getTime() : Date.now(),
    // Keep the shape used by Frontend/App.jsx working as well.
    note: body,
    noteId: String(note._id),
    label: note.label || note.group || "General",
    color: note.color,
  };
}

router.post("/entry", authenticateToken, async (req, res) => {
  const result = noteEntrySchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: validationMessage(result) });
  }

  try {
    const { body, note: legacyNote, clientKey } = result.data;
    const noteText = body ?? legacyNote ?? "";
    const group = result.data.g || result.data.group || result.data.label || "General";
    const label = result.data.label || group.slice(0, 24) || "General";
    let note = clientKey
      ? await Note.findOne({ userId: req.user, clientKey }).select("+passwordHash")
      : null;
    const alreadyCreated = Boolean(note);

    if (note?.locked) {
      return res.status(409).json({ message: "Unlock this note before editing it" });
    }

    if (!note) note = new Note({ userId: req.user, clientKey });
    note.note = encryptNote(noteText);
    note.title = result.data.title;
    note.group = group;
    note.label = label;
    note.tags = result.data.tags;
    note.pinned = result.data.pinned;
    note.color = result.data.color || note.color || randomPaperColor();
    note.deletedAt = null;
    await note.save();

    return res.status(alreadyCreated ? 200 : 201).json({
      message: "Note added successfully",
      notesId: String(note._id),
      data: stateNote(note),
    });
  } catch (error) {
    console.error("Create note error:", error.message);
    return res.status(500).json({ message: "Failed to add note" });
  }
});

router.delete("/delete", authenticateToken, async (req, res) => {
  const { noteId, deleteToken } = req.body || {};
  if (!isObjectId(noteId)) {
    return res.status(400).json({ message: "A valid note ID is required" });
  }

  try {
    const note = await Note.findOne({
      _id: noteId,
      userId: req.user,
      deletedAt: null,
    }).select("locked");
    if (!note) return res.status(404).json({ message: "Note not found" });
    if (note.locked && !hasNoteDeleteGrant(deleteToken, req.user, noteId)) {
      return res
        .status(403)
        .json({ message: "Unlock this note before deleting it" });
    }

    await Note.deleteOne({ _id: noteId, userId: req.user });

    await NotePasswordReset.deleteMany({ noteId, userId: req.user });
    return res.json({ message: "Note deleted successfully" });
  } catch (error) {
    console.error("Delete note error:", error.message);
    return res.status(500).json({ message: "Failed to delete note" });
  }
});

router.patch("/edit", authenticateToken, async (req, res) => {
  const result = noteSchema.safeParse(req.body);
  const { noteId } = req.body || {};
  if (!result.success) {
    return res.status(400).json({ message: validationMessage(result) });
  }
  if (!isObjectId(noteId)) {
    return res.status(400).json({ message: "A valid note ID is required" });
  }

  try {
    const note = await Note.findOneAndUpdate(
      { _id: noteId, userId: req.user, deletedAt: null },
      {
        $set: {
          note: encryptNote(result.data.note),
          label: result.data.label || "General",
        },
      },
      { new: true, runValidators: true },
    );
    if (!note) return res.status(404).json({ message: "Note not found" });
    return res.json({
      message: "Note updated successfully",
      data: publicNote(note),
    });
  } catch (error) {
    console.error("Edit note error:", error.message);
    return res.status(500).json({ message: "Failed to update note" });
  }
});

router.get("/notes", authenticateToken, async (req, res) => {
  try {
    const [notes, user] = await Promise.all([
      Note.find({ userId: req.user, deletedAt: null })
        .sort({ createdAt: -1, _id: -1 })
        .lean(),
      User.findById(req.user).select("groups").lean(),
    ]);
    return res.json({
      allNotes: notes.map(stateNote),
      allGroups: user?.groups || [],
    });
  } catch (error) {
    console.error("Get notes error:", error.message);
    return res.status(500).json({ message: "Failed to fetch notes" });
  }
});

router.put("/state", authenticateToken, async (req, res) => {
  const result = noteStateSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: validationMessage(result) });
  }

  const { notes: incomingNotes, groups, deleteTokens } = result.data;
  try {
    const storedNotes = await Note.find({ userId: req.user })
      .select("+passwordHash")
      .lean();
    const activeNotes = storedNotes.filter((note) => !note.deletedAt);
    const byId = new Map(storedNotes.map((note) => [String(note._id), note]));
    const byClientKey = new Map(
      storedNotes
        .filter((note) => note.clientKey)
        .map((note) => [note.clientKey, note]),
    );
    const matchedIds = new Set();
    const resolved = incomingNotes.map((item) => {
      const id = String(item.id ?? "");
      const matchedId = isObjectId(id) ? byId.get(id) : null;
      const existing =
        matchedId || (item.clientKey && byClientKey.get(item.clientKey));
      if (existing) matchedIds.add(String(existing._id));
      return { item, existing };
    });

    const removedNotes = activeNotes.filter(
      (note) => !matchedIds.has(String(note._id)),
    );
    const unauthorizedDelete = removedNotes.find(
      (note) =>
        note.locked &&
        !hasNoteDeleteGrant(deleteTokens[String(note._id)], req.user, note._id),
    );
    if (unauthorizedDelete) {
      return res
        .status(403)
        .json({ message: "Unlock a locked note before deleting it" });
    }

    if (
      resolved.some(
        ({ item, existing }) =>
          item.locked && (!existing || !existing.passwordHash),
      )
    ) {
      return res
        .status(400)
        .json({ message: "Set a PIN before locking this note" });
    }
    if (
      resolved.some(({ item, existing }) => existing?.locked && !item.locked)
    ) {
      return res
        .status(403)
        .json({ message: "Unlock a locked note before editing it" });
    }

    const deletedAt = new Date();
    for (const { item, existing } of resolved) {
      const clientKey =
        existing?.clientKey ||
        item.clientKey ||
        (item.id != null ? `local-${item.id}` : null);
      const document = existing
        ? await Note.findOne({ _id: existing._id, userId: req.user }).select(
            "+passwordHash",
          )
        : new Note({ userId: req.user, clientKey, note: "" });

      document.clientKey = clientKey;
      document.title = item.title;
      document.group = item.g;
      document.tags = item.tags;
      document.pinned = item.pinned;
      document.label = item.g.slice(0, 24) || "General";
      document.locked = item.locked;
      if (!item.locked) document.note = encryptNote(item.body);
      document.deletedAt = null;
      await document.save();
    }

    for (const note of removedNotes) {
      await Note.updateOne(
        { _id: note._id, userId: req.user },
        { $set: { deletedAt } },
      );
    }

    const user = await User.findByIdAndUpdate(
      req.user,
      { $set: { groups } },
      { new: true, runValidators: true },
    ).select("groups");
    const savedNotes = await Note.find({ userId: req.user, deletedAt: null })
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.json({
      allNotes: savedNotes.map(stateNote),
      allGroups: user?.groups || [],
    });
  } catch (error) {
    console.error("Sync note state error:", error.message);
    return res.status(500).json({ message: "Could not save your notes" });
  }
});

router.post("/lock", authenticateToken, async (req, res) => {
  const { noteId, password, pin } = req.body || {};
  if (!isObjectId(noteId)) {
    return res.status(400).json({ message: "A valid note ID is required" });
  }
  const passwordResult =
    typeof pin === "string" && /^\d{4}$/.test(pin)
      ? { success: true, data: pin }
      : notePasswordSchema.safeParse(password);
  if (!passwordResult.success) {
    return res.status(400).json({
      message:
        "Password must be 8–12 characters with uppercase and lowercase letters, a number, and a special character. Spaces are not allowed.",
    });
  }

  try {
    const passwordHash = await bcrypt.hash(passwordResult.data, 12);
    const note = await Note.findOneAndUpdate(
      { _id: noteId, userId: req.user, deletedAt: null },
      { $set: { locked: true, passwordHash } },
      { new: true },
    );
    if (!note) return res.status(404).json({ message: "Note not found" });
    return res.json({
      message: "Note locked successfully",
      data: { id: String(note._id), locked: note.locked },
    });
  } catch (error) {
    console.error("Lock note error:", error.message);
    return res.status(500).json({ message: "Failed to lock note" });
  }
});

router.post("/unlock", authenticateToken, async (req, res) => {
  const { noteId, password, pin, removeLock = false } = req.body || {};
  const suppliedPassword = pin ?? password;
  if (
    !isObjectId(noteId) ||
    typeof suppliedPassword !== "string" ||
    !suppliedPassword.trim()
  ) {
    return res
      .status(400)
      .json({ message: "Note ID and password are required" });
  }

  try {
    const note = await Note.findOne({
      _id: noteId,
      userId: req.user,
      deletedAt: null,
    }).select("+passwordHash");
    if (!note) return res.status(404).json({ message: "Note not found" });

    const passwordMatches =
      note.passwordHash &&
      (await bcrypt.compare(suppliedPassword, note.passwordHash));
    if (!passwordMatches) {
      return res.status(401).json({ message: "Wrong password. Try again." });
    }
    if (removeLock) {
      note.locked = false;
      note.passwordHash = null;
      await note.save();
    }
    const body = decryptNote(note.note);
    return res.json({
      message: "Note unlocked successfully",
      data: [
        {
          id: String(note._id),
          note: body,
          body,
          g: note.group || note.label || "General",
          title: note.title || "",
          tags: note.tags || [],
          pinned: Boolean(note.pinned),
          locked: Boolean(note.locked),
        },
      ],
      deleteToken: note.locked
        ? createNoteDeleteGrant(req.user, note._id)
        : null,
    });
  } catch (error) {
    console.error("Unlock note error:", error.message);
    return res.status(500).json({ message: "Failed to unlock note" });
  }
});

router.post("/forget-password", authenticateToken, async (req, res) => {
  const { noteId } = req.body || {};
  if (!isObjectId(noteId)) {
    return res.status(400).json({ message: "A valid note ID is required" });
  }

  const apiKey = process.env.RESEND_API_KEY || process.env.SMTP_PASS;
  if (!apiKey) {
    return res
      .status(503)
      .json({ message: "Password reset email is not configured" });
  }

  try {
    const [note, user] = await Promise.all([
      Note.findOne({ _id: noteId, userId: req.user, deletedAt: null }).select(
        "_id",
      ),
      User.findById(req.user).select("email"),
    ]);
    console.log(user);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (!note) return res.status(404).json({ message: "Note not found" });

    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const resetToken = await NotePasswordReset.create({
      userId: req.user,
      noteId,
      tokenHash,
      expiresAt,
    });

    const frontendUrl =
      process.env.FRONTEND_URL ||
      process.env.FRONTEND_LIVE_URL ||
      "http://localhost:5173";
    const resetUrl = new URL("/reset-note-password", frontendUrl);
    resetUrl.searchParams.set("token", token);
    const resetLink = resetUrl.toString();
    const resend = new Resend(apiKey);
    const from =
      process.env.RESEND_FROM ||
      process.env.SMTP_FROM ||
      "InSaveNote <noreply@insavenote.nikhiljha.in>";
    const { data, error } = await resend.emails.send({
      from: from || "noreply@insavenote.nikhiljha.in",
      to: user.email,
      template: {
        id: "password-reset",
        variables: {
          RESET_LINK: resetLink,
          YEAR: new Date().getFullYear().toString(),
        },
      },
    });

    if (error) {
      await resetToken.deleteOne();
      console.error("Send note reset email error:", error.message);
      return res
        .status(502)
        .json({ message: "Could not send the password reset email" });
    }

    return res.json({
      message: "reset link has been sent.",
    });
  } catch (error) {
    console.error("Request note password reset error:", error.message);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== "string" || !/^[a-f\d]{64}$/i.test(token)) {
    return res.status(400).json({ message: "Invalid or expired token" });
  }
  const passwordResult = resetPasswordSchema.safeParse(password);
  if (!passwordResult.success) {
    return res.status(400).json({
      message:
        "Password must be 8 to 128 characters and cannot contain only spaces",
    });
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date();
    const resetToken = await NotePasswordReset.findOneAndUpdate(
      { tokenHash, usedAt: null, expiresAt: { $gt: now } },
      { $set: { usedAt: now } },
      { new: true },
    );
    if (!resetToken) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    const passwordHash = await bcrypt.hash(passwordResult.data, 12);
    const note = await Note.findOneAndUpdate(
      { _id: resetToken.noteId, userId: resetToken.userId, deletedAt: null },
      { $set: { passwordHash, locked: true } },
      { new: true },
    );
    if (!note) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    return res.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("Reset note password error:", error.message);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

export default router;
