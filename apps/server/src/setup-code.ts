import { randomInt, timingSafeEqual } from "node:crypto";

// No 0/O, 1/I/L: the code is read from a log and typed by hand.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** A single-use setup code, e.g. "K7QX-M4PD-9HTR" (about 59 bits). */
export function generateSetupCode(): string {
  const groups: string[] = [];
  for (let g = 0; g < 3; g++) {
    let group = "";
    for (let i = 0; i < 4; i++) group += ALPHABET[randomInt(ALPHABET.length)];
    groups.push(group);
  }
  return groups.join("-");
}

/** Accepts the code however it was typed: case, spaces and dashes don't matter. */
export function setupCodeMatches(expected: string, typed: string): boolean {
  const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const a = Buffer.from(normalize(expected));
  const b = Buffer.from(normalize(typed));
  return a.length === b.length && timingSafeEqual(a, b);
}
