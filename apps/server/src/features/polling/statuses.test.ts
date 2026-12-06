import type { StatusesResponse } from "@kankyo/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { startSignedIn, type Harness } from "../../shared/testing/harness.js";
import { expectNoSecretLeaked } from "../../shared/testing/secrets.js";

const POLL_MS = 15_000;

let kankyo: Harness;
let pihole: FakePihole;
beforeEach(async () => {
  kankyo = await startSignedIn();
  pihole = await startFakePihole();
});
afterEach(async () => {
  await kankyo.close();
  await pihole.close();
});

const nowSeconds = () => Math.floor(kankyo.clock.now() / 1000);

async function addPihole(name: string): Promise<string> {
  const res = await kankyo.client.api.instances.$post({ json: { app: "pihole", url: pihole.url, password: pihole.password, name } });
  if (res.status !== 201) throw new Error(`expected the Instance to save, got ${res.status}`);
  const { id } = await res.json();
  await kankyo.idle();
  return id;
}

async function statuses(): Promise<StatusesResponse> {
  const res = await kankyo.client.api.statuses.$get();
  expect(res.status).toBe(200);
  return res.json();
}

describe("GET /api/statuses: each Instance's live Status, for the Instance pages", () => {
  it("gives each Instance's Status and when its last Snapshot was taken, in the list's order, against the server's clock", async () => {
    await addPihole("Basement Pi-hole");
    await addPihole("Attic Pi-hole");
    const listed = (await (await kankyo.client.api.instances.$get()).json()).map((i) => i.id);

    expect(await statuses()).toEqual({
      now: kankyo.clock.now(),
      statuses: listed.map((instanceId) => ({ instanceId, status: "ok", statusDetail: null, snapshotTakenAt: nowSeconds() })),
    });
  });

  it("follows the poller: down once the Instance stops answering, keeping the old Snapshot's time", async () => {
    const id = await addPihole("Basement Pi-hole");
    const takenAt = nowSeconds();
    pihole.hang();
    await kankyo.tick(POLL_MS);

    expect((await statuses()).statuses).toEqual([{ instanceId: id, status: "down", statusDetail: null, snapshotTakenAt: takenAt }]);
  });

  it("says unknown with no Snapshot before the first poll has answered", async () => {
    pihole.hang();
    const res = await kankyo.client.api.instances.$post({
      json: { app: "pihole", url: pihole.url, password: pihole.password, name: "Basement Pi-hole", saveAnyway: true },
    });
    const saved = await res.json();
    if (res.status !== 201 || !("id" in saved)) throw new Error(`expected the Instance to save, got ${res.status}`);

    expect((await statuses()).statuses).toEqual([{ instanceId: saved.id, status: "unknown", statusDetail: null, snapshotTakenAt: null }]);
  });

  it("needs a session, and never carries a Credential", async () => {
    await addPihole("Basement Pi-hole");
    expect((await kankyo.newBrowser().client.api.statuses.$get()).status).toBe(401);
    await statuses();
    expectNoSecretLeaked(kankyo, [pihole.password]);
  });
});
