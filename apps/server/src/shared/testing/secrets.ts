import { expect } from "vitest";
import type { Harness } from "./harness.js";

/**
 * Seam 1's secrets check: no secret in any response body or header the browser received, nor in
 * any log line, across everything a test did. Later tickets add their secrets (the SID) and
 * their responses (the Board, the activity page) to the scenarios that call it.
 */
export function expectNoSecretLeaked(kankyo: Harness, secrets: readonly string[]): void {
  expect(kankyo.responses.length).toBeGreaterThan(0);
  for (const secret of secrets) {
    expect(secret.length).toBeGreaterThan(0);
    for (const res of kankyo.responses) {
      expect(res.body, `response body (HTTP ${res.status})`).not.toContain(secret);
      for (const [name, value] of res.headers) expect(value, `response header ${name}`).not.toContain(secret);
    }
    for (const line of kankyo.logs) expect(line, "log line").not.toContain(secret);
  }
}
