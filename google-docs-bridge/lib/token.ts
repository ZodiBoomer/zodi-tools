import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type BridgeCredential = {
  refreshToken: string;
  email: string;
  documentId: string;
  issuedAt: number;
};

function keyBytes(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new Error("TOKEN_ENCRYPTION_KEY is not configured.");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  return key;
}

export function sealCredential(value: BridgeCredential): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map(part => part.toString("base64url")).join(".");
}

export function openCredential(token: string): BridgeCredential {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid bridge token.");
  const [iv, tag, encrypted] = parts.map(part => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), iv);
  decipher.setAuthTag(tag);
  const decoded = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  const value = JSON.parse(decoded.toString("utf8")) as BridgeCredential;
  if (!value.refreshToken || !value.documentId || !value.email) throw new Error("Invalid bridge token payload.");
  if (value.documentId !== process.env.GOOGLE_DOC_ID) throw new Error("This token is not authorized for the configured document.");
  const allowed = process.env.ALLOWED_GOOGLE_EMAIL?.trim().toLowerCase();
  if (allowed && value.email.toLowerCase() !== allowed) throw new Error("This Google account is not allowed.");
  return value;
}
