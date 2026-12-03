import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Criptografia do refresh token do Google antes de ir para o banco.
 * Chave AES-256 derivada (HKDF-SHA256) do GOOGLE_CLIENT_SECRET, que só existe no servidor.
 * Formato: base64url(iv[12] | tag[16] | ciphertext).
 */
function key(secret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "studymed", "studymed-drive-refresh-token", 32));
}

export function encryptToken(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64url");
}

export function decryptToken(payload: string, secret: string): string {
  const buf = Buffer.from(payload, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}
