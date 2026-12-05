import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const KEY_BYTES = 32;

/**
 * Loads the master key from the keys folder, generating it on first start (ADR-0007).
 * The file is created with 0600 and never rewritten.
 */
export function loadOrCreateMasterKey(keysPath: string): Buffer {
  mkdirSync(keysPath, { recursive: true, mode: 0o700 });
  const file = join(keysPath, "master.key");
  try {
    const key = readFileSync(file);
    if (key.length !== KEY_BYTES) throw new Error("master key has the wrong length");
    return key;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const key = randomBytes(KEY_BYTES);
  writeFileSync(file, key, { mode: 0o600, flag: "wx" });
  chmodSync(file, 0o600);
  return key;
}
