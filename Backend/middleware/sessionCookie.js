import { createHash, randomBytes } from "node:crypto";
import Session from "../model/sessionSchema.js";

export const SESSION_COOKIE = "connect.sid";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function cookieSameSite() {
  const value = (process.env.COOKIE_SAME_SITE || "Lax").toLowerCase();
  if (value === "strict") return "Strict";
  if (value === "none") return "None";
  return "Lax";
}

function getCookieValue(req) {
  const cookieHeader = req.headers.cookie || "";
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) return null;

  try {
    const value = decodeURIComponent(cookie.slice(SESSION_COOKIE.length + 1));
    return /^[a-f\d]{64}$/i.test(value) ? value : null;
  } catch {
    return null;
  }
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function cookieAttributes(value, maxAge) {
  const sameSite = cookieSameSite();
  const secure = process.env.NODE_ENV === "production" || sameSite === "None";
  const attributes = [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    `SameSite=${sameSite}`,
    `Max-Age=${maxAge}`,
  ];
  if (secure) attributes.push("Secure");
  return attributes.join("; ");
}

export async function createSession(res, userId) {
  const token = randomBytes(32).toString("hex");
  await Session.create({
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS * 1000),
  });
  res.setHeader(
    "Set-Cookie",
    cookieAttributes(token, SESSION_TTL_SECONDS),
  );
}

export async function getSessionUserId(req) {
  const token = getCookieValue(req);
  if (!token) return null;

  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  })
    .select("userId")
    .lean();
  return session ? String(session.userId) : null;
}

export async function destroySession(req, res) {
  const token = getCookieValue(req);
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
  res.setHeader("Set-Cookie", cookieAttributes("", 0));
}
