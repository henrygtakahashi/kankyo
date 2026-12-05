import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { startSignedIn, type Harness } from "../../shared/testing/harness.js";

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

describe("adding a Pi-hole Instance", () => {
  it("tests the connection, saves it, and shows only when the password was saved", async () => {
    const draft = { app: "pihole" as const, url: pihole.url, password: pihole.password };

    const test = await kankyo.client.api.instances.test.$post({ json: draft });
    expect(test.status).toBe(200);
    expect(await test.json()).toEqual({ outcome: "ok" });

    const created = await kankyo.client.api.instances.$post({ json: draft });
    expect(created.status).toBe(201);
    const instance = await created.json();
    expect(instance).toEqual({
      id: expect.any(String) as string,
      app: "pihole",
      name: "Pi-hole",
      url: pihole.url,
      actionsEnabled: false,
      certificateFingerprint: null,
      credentialSavedAt: nowSeconds(),
      lastTest: { at: nowSeconds(), result: "ok" },
    });

    const list = await kankyo.client.api.instances.$get();
    expect(await list.json()).toEqual([instance]);
    // The connection test logs out again: Pi-hole's sessions are limited.
    expect(pihole.openSessions()).toEqual([]);
  });
});
