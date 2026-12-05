import type { InstanceView } from "@kankyo/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { startSignedIn, type Harness } from "../../shared/testing/harness.js";
import { expectNoSecretLeaked } from "../../shared/testing/secrets.js";

let kankyo: Harness;
let pihole: FakePihole;
let tlsPihole: FakePihole;
beforeEach(async () => {
  kankyo = await startSignedIn();
  pihole = await startFakePihole();
  tlsPihole = await startFakePihole({ tls: true });
});
afterEach(async () => {
  await kankyo.close();
  await pihole.close();
  await tlsPihole.close();
});

const wrongPassword = "a wrong app password 9f2c";
const newPassword = "the replacement app password 77ad";

describe("the Credential and the Pi-hole SID", () => {
  it("never appear in a response or a log line, on success or on any error, the Board included", async () => {
    pihole.setPassword("the real app password 41be");
    const api = kankyo.client.api.instances;
    const draft = { app: "pihole" as const, url: pihole.url, password: pihole.password };

    // Adding: test and save, then every refusal.
    await api.test.$post({ json: draft });
    const saved = await api.$post({ json: draft });
    const { id } = (await saved.json()) as InstanceView;
    // The Board, once the first poll has read the Pi-hole.
    await kankyo.idle();
    await kankyo.client.api.board.$get();
    await api.test.$post({ json: { ...draft, password: wrongPassword } });
    await api.$post({ json: { ...draft, password: wrongPassword } });
    await api.$post({ json: { ...draft, url: "http://127.0.0.1:1" } });
    await api.$post({ json: { app: "pihole", url: tlsPihole.url, password: tlsPihole.password } });
    // Malformed requests that carry the password: never echoed back.
    await kankyo.request("/api/instances", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: `{"app":"pihole","url":"not a url","password":"${pihole.password}"}`,
    });
    await kankyo.request("/api/instances", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: `{"app":"pihole","password":"${pihole.password}"`,
    });
    // Signed out: refused without reading the body.
    await kankyo.newBrowser().request("/api/instances", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(draft),
    });

    // Managing: re-test, replace (refused, then accepted), trust a wrong certificate, 404s.
    await api[":id"].test.$post({ param: { id } });
    await api[":id"].credential.$put({ param: { id }, json: { password: wrongPassword } });
    pihole.setPassword(newPassword);
    await api[":id"].test.$post({ param: { id } });
    await api[":id"].credential.$put({ param: { id }, json: { password: newPassword } });
    await kankyo.idle();
    await kankyo.client.api.board.$get();
    await api[":id"].$get({ param: { id } });
    await api.$get();
    await api[":id"].credential.$put({ param: { id: "no-such-instance" }, json: { password: newPassword } });
    await api[":id"].$delete({ param: { id } });

    const sids = pihole.requests.flatMap((r) => (typeof r.headers["x-ftl-sid"] === "string" ? [r.headers["x-ftl-sid"]] : []));
    expect(sids.length).toBeGreaterThan(0);
    expectNoSecretLeaked(kankyo, ["the real app password 41be", wrongPassword, newPassword, tlsPihole.password, ...sids]);
    // The password goes to the Pi-hole only in a login body: never in a path or a header.
    for (const req of [...pihole.requests, ...tlsPihole.requests]) {
      expect(req.path).not.toContain("password");
      for (const value of Object.values(req.headers)) expect(String(value)).not.toMatch(/app password/);
    }
  });
});
