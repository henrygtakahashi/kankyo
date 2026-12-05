/**
 * Opt-in contract test against the owner's real Pi-hole, to catch drift between it and the
 * recorded fixtures the fake replays. Skipped unless both variables are set, for example:
 *
 *   KANKYO_PIHOLE_URL=http://192.168.1.2:8081 KANKYO_PIHOLE_PASSWORD=... npx vitest run contract
 *
 * Read calls only: login, blocking state, 24-hour summary, logout. It never pauses or changes
 * anything on the Pi-hole.
 */
import { describe, expect, it } from "vitest";
import { PiholeSession } from "./session.js";

const url = process.env.KANKYO_PIHOLE_URL;
const password = process.env.KANKYO_PIHOLE_PASSWORD;

describe.skipIf(!url || !password)("the real Pi-hole", () => {
  it("answers the read calls in the shapes the fake replays, and the session is logged out", async () => {
    const session = new PiholeSession();
    const result = await session.read({ url: url!, password: () => password!, pin: null, timeoutMs: 10_000 });
    await session.logout();

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.values).toEqual({
      blocking_status: expect.objectContaining({ value: expect.stringMatching(/^(enabled|disabled|paused)$/) as string }) as object,
      queries_total: expect.any(Number) as number,
      percent_blocked: expect.any(Number) as number,
    });
  });
});
