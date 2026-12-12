import { createHmac, timingSafeEqual } from "node:crypto";

const GRANT_TTL_MS = 5 * 60 * 1000;

function signature(payload) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters");
  }
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createNoteDeleteGrant(userId, noteId) {
  const payload = Buffer.from(
    JSON.stringify({
      userId: String(userId),
      noteId: String(noteId),
      expiresAt: Date.now() + GRANT_TTL_MS,
    }),
  ).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function hasNoteDeleteGrant(grant, userId, noteId) {
  if (typeof grant !== "string") return false;
  const separator = grant.lastIndexOf(".");
  if (separator < 1) return false;

  try {
    const payload = grant.slice(0, separator);
    const actual = Buffer.from(grant.slice(separator + 1), "base64url");
    const expected = Buffer.from(signature(payload), "base64url");
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      return false;
    }

    const grantData = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (
      grantData.userId === String(userId) &&
      grantData.noteId === String(noteId) &&
      Number.isFinite(grantData.expiresAt) &&
      grantData.expiresAt > Date.now()
    );
  } catch {
    return false;
  }
}
