import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Credentials are encrypted with AES-256-GCM under the master key from /keys (ADR-0007). Each
 * write gets a fresh 12-byte nonce, and the Instance id is bound in as associated data, so a
 * sealed Credential copied onto another Instance doesn't open.
 */
export interface SealedCredential {
  /** The encrypted bytes followed by the 16-byte GCM tag. */
  ciphertext: Buffer;
  nonce: Buffer;
}

const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export function sealCredential(masterKey: Buffer, instanceId: string, plaintext: string): SealedCredential {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", masterKey, nonce);
  cipher.setAAD(Buffer.from(instanceId, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return { ciphertext: Buffer.concat([encrypted, cipher.getAuthTag()]), nonce };
}

/** Throws when the key, the Instance or the bytes don't match: never returns a wrong secret. */
export function openCredential(masterKey: Buffer, instanceId: string, sealed: SealedCredential): string {
  const decipher = createDecipheriv("aes-256-gcm", masterKey, sealed.nonce);
  decipher.setAAD(Buffer.from(instanceId, "utf8"));
  decipher.setAuthTag(sealed.ciphertext.subarray(sealed.ciphertext.length - TAG_BYTES));
  const body = sealed.ciphertext.subarray(0, sealed.ciphertext.length - TAG_BYTES);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}
