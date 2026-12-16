import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { startSignedIn, type Harness } from "../../shared/testing/harness.js";

const POLL_MS = 15_000;

let kankyo: Harness;
let pihole: FakePihole;
beforeEach(async () => {
  // Long enough that a held answer is never taken for no answer while the test moves the clock.
  kankyo = await startSignedIn({ outboundTimeoutMs: 10_000 });
  pihole = await startFakePihole();
});
afterEach(async () => {
  await kankyo.close();
  await pihole.close();
});

/** Polls started so far: each poll's read opens with the blocking state. */
const pollsStarted = () => pihole.requests.filter((r) => r.method === "GET" && r.path === "/api/dns/blocking").length;

/** Waits (in real time) until the fake Pi-hole has received the opening request of poll number `n`. */
const pollHasStarted = (n: number) => vi.waitFor(() => expect(pollsStarted()).toBe(n));

async function snapshotTakenAt(): Promise<number | null> {
  const { statuses } = await (await kankyo.client.api.statuses.$get()).json();
  return statuses[0]!.snapshotTakenAt;
}

async function addPihole(): Promise<void> {
  const res = await kankyo.client.api.instances.$post({ json: { app: "pihole", url: pihole.url, password: pihole.password, name: "Basement Pi-hole" } });
  if (res.status !== 201) throw new Error(`expected the Instance to save, got ${res.status}`);
  await kankyo.idle();
}

describe("poll cadence: every 15 s from the start of one read to the start of the next", () => {
  it("starts the next poll 15 s after the previous one started, however long its read took", async () => {
    await addPihole();
    expect(pollsStarted()).toBe(1);

    // The second poll starts on time, and its read takes 4 s on the clock.
    const release = pihole.hold();
    kankyo.clock.advance(POLL_MS);
    const secondStarted = kankyo.clock.now();
    await pollHasStarted(2);
    kankyo.clock.advance(4_000);
    release();
    await kankyo.idle();

    // The Snapshot is timed from the start of its read, so the next one, 15 s later, is never early.
    expect(await snapshotTakenAt()).toBe(secondStarted);

    // The third is due 15 s after the second started, 11 s after its read ended.
    await kankyo.tick(11_000 - 1);
    expect(pollsStarted()).toBe(2);
    await kankyo.tick(1);
    expect(pollsStarted()).toBe(3);
  });

  it("never overlaps a read that takes longer than the interval: the next poll starts when it ends", async () => {
    await addPihole();

    const release = pihole.hold();
    kankyo.clock.advance(POLL_MS);
    await pollHasStarted(2);
    kankyo.clock.advance(20_000);
    // Overdue, but the read is still out: no second read alongside it.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(pollsStarted()).toBe(2);

    release();
    await kankyo.idle();
    await kankyo.tick(0);
    expect(pollsStarted()).toBe(3);
  });
});
