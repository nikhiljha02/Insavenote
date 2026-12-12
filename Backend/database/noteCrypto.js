import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION_PREFIX = "enc:v1:";
const IV_LENGTH = 12;
let encryptionKey;

function getEncryptionKey() {
  if (encryptionKey) return encryptionKey;

  const configuredKey = process.env.NOTES_ENCRYPTION_KEY?.trim();
  if (!configuredKey) {
    throw new Error(
      "NOTES_ENCRYPTION_KEY is required. Generate one with: openssl rand -base64 32",
    );
  }

  const key = /^[\da-f]{64}$/i.test(configuredKey)
    ? Buffer.from(configuredKey, "hex")
    : Buffer.from(configuredKey, "base64");
  if (key.length !== 32) {
    throw new Error(
      "NOTES_ENCRYPTION_KEY must contain 32 bytes in base64 or 64 hexadecimal characters",
    );
  }

  encryptionKey = key;
  return encryptionKey;
}

export function assertNoteEncryptionKey() {
  getEncryptionKey();
}

export function encryptNote(plaintext) {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  return [
    VERSION_PREFIX.slice(0, -1),
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

export function decryptNote(value) {
  // Returning unprefixed values also lets the API read plaintext notes during
  // imports from an older database.
  if (typeof value !== "string" || !value.startsWith(VERSION_PREFIX)) {
    return value;
  }

  const [version, versionNumber, encodedIv, encodedTag, encodedCiphertext, ...extra] =
    value.split(":");
  if (
    version !== "enc" ||
    versionNumber !== "v1" ||
    !encodedIv ||
    !encodedTag ||
    encodedCiphertext === undefined ||
    extra.length > 0
  ) {
    throw new Error("Stored note has an invalid encrypted format");
  }

  const iv = Buffer.from(encodedIv, "base64");
  const authTag = Buffer.from(encodedTag, "base64");
  if (iv.length !== IV_LENGTH || authTag.length !== 16) {
    throw new Error("Stored note has an invalid encrypted format");
  }

  try {
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([
      decipher.update(Buffer.from(encodedCiphertext, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error(
      "Could not decrypt note; verify NOTES_ENCRYPTION_KEY and stored note data",
    );
  }
}
