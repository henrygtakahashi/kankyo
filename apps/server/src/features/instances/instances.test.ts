import { createServer } from "node:net";
import type { CreateInstanceRequest, InstanceView } from "@kankyo/core";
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

/** Saves an Instance that must save, and returns it. */
async function save(json: CreateInstanceRequest): Promise<InstanceView> {
  const res = await kankyo.client.api.instances.$post({ json });
  if (res.status !== 201) throw new Error(`expected the Instance to save, got ${res.status}`);
  return await res.json();
}

describe("adding a Pi-hole Instance", () => {
  it("tests the connection, saves it, and shows only when the password was saved", async () => {
    const draft = { app: "pihole" as const, url: pihole.url, password: pihole.password };

    const test = await kankyo.client.api.instances.test.$post({ json: draft });
    expect(test.status).toBe(200);
    expect(await test.json()).toEqual({ outcome: "ok" });
    // The connection test logs out again: Pi-hole's sessions are limited.
    expect(pihole.openSessions()).toEqual([]);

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
  });

  it("blocks saving when the Credential is rejected", async () => {
    const draft = { app: "pihole" as const, url: pihole.url, password: "not the app password" };

    const test = await kankyo.client.api.instances.test.$post({ json: draft });
    expect(await test.json()).toEqual({ outcome: "credential_rejected" });

    const created = await kankyo.client.api.instances.$post({ json: { ...draft, saveAnyway: true } });
    expect(created.status).toBe(422);
    expect(await created.json()).toEqual({ error: "credential_rejected" });
    expect(await (await kankyo.client.api.instances.$get()).json()).toEqual([]);
  });
});

/** A localhost port nothing listens on. */
async function closedPort(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${port}`;
}

describe("an unreachable Pi-hole", () => {
  it("can be saved anyway, and starts with an unreachable test", async () => {
    const draft = { app: "pihole" as const, url: await closedPort(), password: "app password" };

    expect(await (await kankyo.client.api.instances.test.$post({ json: draft })).json()).toEqual({ outcome: "unreachable" });

    const refused = await kankyo.client.api.instances.$post({ json: draft });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "unreachable" });

    const saved = await kankyo.client.api.instances.$post({ json: { ...draft, saveAnyway: true } });
    expect(saved.status).toBe(201);
    expect(await saved.json()).toMatchObject({ lastTest: { result: "unreachable" } });
  });

  it("counts a Pi-hole that never answers as unreachable", async () => {
    pihole.hang();
    const test = await kankyo.client.api.instances.test.$post({ json: { app: "pihole", url: pihole.url, password: pihole.password } });
    expect(await test.json()).toEqual({ outcome: "unreachable" });
  });
});

describe("a Pi-hole with a self-signed certificate", () => {
  let tlsPihole: FakePihole;
  beforeEach(async () => {
    tlsPihole = await startFakePihole({ tls: true });
  });
  afterEach(async () => {
    await tlsPihole.close();
  });
  const draft = () => ({ app: "pihole" as const, url: tlsPihole.url, password: tlsPihole.password });

  it("shows the certificate's fingerprint, sends nothing until it is trusted, and pins it", async () => {
    const test = await kankyo.client.api.instances.test.$post({ json: draft() });
    expect(await test.json()).toEqual({ outcome: "untrusted_certificate", fingerprint: tlsPihole.fingerprint() });
    const refused = await kankyo.client.api.instances.$post({ json: draft() });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "untrusted_certificate", fingerprint: tlsPihole.fingerprint() });
    // The password never went to a certificate nobody trusted.
    expect(tlsPihole.requests).toEqual([]);

    const trusted = { ...draft(), trustFingerprint: tlsPihole.fingerprint() };
    expect(await (await kankyo.client.api.instances.test.$post({ json: trusted })).json()).toEqual({ outcome: "ok" });
    const instance = await save(trusted);
    expect(instance).toMatchObject({ certificateFingerprint: tlsPihole.fingerprint(), lastTest: { result: "ok" } });

    const retest = await kankyo.client.api.instances[":id"].test.$post({ param: { id: instance.id } });
    expect(await retest.json()).toMatchObject({ outcome: "ok" });
  });

  it("detects a later certificate change on the next test, until the new one is trusted", async () => {
    const { id } = await save({ ...draft(), trustFingerprint: tlsPihole.fingerprint() });
    const first = tlsPihole.fingerprint();

    tlsPihole.rotateCertificate();
    const sent = tlsPihole.requests.length;
    const retest = await kankyo.client.api.instances[":id"].test.$post({ param: { id } });
    expect(await retest.json()).toMatchObject({
      outcome: "certificate_changed",
      fingerprint: tlsPihole.fingerprint(),
      instance: { certificateFingerprint: first, lastTest: { result: "certificate_changed" } },
    });
    expect(tlsPihole.requests.length).toBe(sent);

    const wrongPin = await kankyo.client.api.instances[":id"].certificate.$post({ param: { id }, json: { fingerprint: first } });
    expect(wrongPin.status).toBe(409);

    const trust = await kankyo.client.api.instances[":id"].certificate.$post({ param: { id }, json: { fingerprint: tlsPihole.fingerprint() } });
    expect(trust.status).toBe(200);
    expect(await trust.json()).toMatchObject({
      outcome: "ok",
      instance: { certificateFingerprint: tlsPihole.fingerprint(), lastTest: { result: "ok" } },
    });
  });
});

describe("managing a saved Instance", () => {
  let id: string;
  beforeEach(async () => {
    ({ id } = await save({ app: "pihole", url: pihole.url, password: pihole.password, name: "Basement Pi-hole" }));
  });
  const param = () => ({ param: { id } });

  it("re-tests with the stored Credential and records the result, even after a restart", async () => {
    kankyo.clock.advance(60_000);
    pihole.setPassword("the owner changed it");
    const rejected = await kankyo.client.api.instances[":id"].test.$post(param());
    expect(await rejected.json()).toMatchObject({
      outcome: "credential_rejected",
      instance: { lastTest: { at: nowSeconds(), result: "credential_rejected" } },
    });

    pihole.setPassword("fake-pihole app password");
    kankyo.restart();
    const ok = kankyo.newBrowser();
    await ok.client.api.login.$post({ json: { username: "owner", password: "correct horse battery staple" } });
    expect(await (await ok.client.api.instances[":id"].test.$post(param())).json()).toMatchObject({ outcome: "ok" });
  });

  it("replaces the Credential only with one that works", async () => {
    pihole.setPassword("new app password");
    const wrong = await kankyo.client.api.instances[":id"].credential.$put({ ...param(), json: { password: "still wrong" } });
    expect(wrong.status).toBe(422);

    kankyo.clock.advance(86_400_000);
    const replaced = await kankyo.client.api.instances[":id"].credential.$put({ ...param(), json: { password: "new app password" } });
    expect(replaced.status).toBe(200);
    expect(await replaced.json()).toMatchObject({ credentialSavedAt: nowSeconds(), lastTest: { result: "ok" } });
    expect(await (await kankyo.client.api.instances[":id"].test.$post(param())).json()).toMatchObject({ outcome: "ok" });
  });

  it("renames it and switches Actions on and off (off by default)", async () => {
    expect(await (await kankyo.client.api.instances[":id"].$get(param())).json()).toMatchObject({
      name: "Basement Pi-hole",
      actionsEnabled: false,
    });
    const renamed = await kankyo.client.api.instances[":id"].$patch({ ...param(), json: { name: "DNS" } });
    expect(await renamed.json()).toMatchObject({ name: "DNS", actionsEnabled: false });
    const on = await kankyo.client.api.instances[":id"].$patch({ ...param(), json: { actionsEnabled: true } });
    expect(await on.json()).toMatchObject({ name: "DNS", actionsEnabled: true });
    const off = await kankyo.client.api.instances[":id"].$patch({ ...param(), json: { actionsEnabled: false } });
    expect(await off.json()).toMatchObject({ actionsEnabled: false });
  });

  it("deletes it with its Credential", async () => {
    const deleted = await kankyo.client.api.instances[":id"].$delete(param());
    expect(deleted.status).toBe(204);
    expect(await (await kankyo.client.api.instances.$get()).json()).toEqual([]);
    expect((await kankyo.client.api.instances[":id"].test.$post(param())).status).toBe(404);
  });
});
