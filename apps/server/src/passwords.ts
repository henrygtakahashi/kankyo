import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const argon2Async = promisify(argon2);

interface Params {
  memory: number;
  passes: number;
  parallelism: number;
  tagLength: number;
}

// Stronger than OWASP's first recommended argon2id configuration (m=19 MiB, t=2, p=1).
const PARAMS: Params = { memory: 65536, passes: 3, parallelism: 4, tagLength: 32 };

function derive(password: string, nonce: Buffer, params: Params): Promise<Buffer> {
  return argon2Async("argon2id", { message: password, nonce, ...params });
}

/** Hashes a password with argon2id into a PHC string (ADR-0006). */
export async function hashPassword(password: string): Promise<string> {
  const nonce = randomBytes(16);
  const hash = await derive(password, nonce, PARAMS);
  const { memory, passes, parallelism } = PARAMS;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${nonce.toString("base64url")}$${hash.toString("base64url")}`;
}

const PHC = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([\w-]+)\$([\w-]+)$/;

export async function verifyPassword(password: string, phc: string): Promise<boolean> {
  const match = PHC.exec(phc);
  if (!match) return false;
  const [, m, t, p, nonce, expected] = match;
  const expectedHash = Buffer.from(expected!, "base64url");
  const actual = await derive(password, Buffer.from(nonce!, "base64url"), {
    memory: Number(m),
    passes: Number(t),
    parallelism: Number(p),
    tagLength: expectedHash.length,
  });
  return timingSafeEqual(actual, expectedHash);
}

let dummyHash: Promise<string> | undefined;

/** Spends the same time as a real check, so an unknown username can't be told apart by timing. */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  await verifyPassword(password, await dummyHash);
}
