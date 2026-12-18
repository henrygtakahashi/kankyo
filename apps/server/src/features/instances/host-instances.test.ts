import { createServer } from "node:net";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { BoardResponse, InstanceView } from "@kankyo/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HOST_USERNAME, startFakeNodeExporter, type FakeNodeExporter } from "../integrations/host/testing/fake-node-exporter.js";
import { startSignedIn, type Harness } from "../../shared/testing/harness.js";
import { expectNoSecretLeaked } from "../../shared/testing/secrets.js";

let kankyo: Harness;
let host: FakeNodeExporter;
beforeEach(async () => {
  kankyo = await startSignedIn();
  host = await startFakeNodeExporter();
});
afterEach(async () => {
  await kankyo.close();
  await host.close();
});

const draft = () => ({ app: "host" as const, url: host.url, password: host.password, name: "server" });

async function testOutcome(json: { app: "host"; url: string; password: string }) {
  const res = await kankyo.client.api.instances.test.$post({ json });
  expect(res.status).toBe(200);
  return await res.json();
}

/** A localhost port nothing listens on. */
async function closedPort(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${port}`;
}

describe("the Host connection test", () => {
  it("asks node_exporter's /metrics twice, first without credentials, then as kankyo", async () => {
    expect(await testOutcome(draft())).toEqual({ outcome: "ok" });

    expect(host.requests.map((r) => [r.method, r.path])).toEqual([
      ["GET", "/metrics"],
      ["GET", "/metrics"],
    ]);
    expect(host.requests[0]!.authorization).toBeUndefined();
    const [scheme, encoded] = host.requests[1]!.authorization!.split(" ");
    expect(scheme).toBe("Basic");
    expect(Buffer.from(encoded!, "base64").toString()).toBe(`${HOST_USERNAME}:${host.password}`);
    expect(HOST_USERNAME).toBe("kankyo");
  });

  it("answers credential_rejected for a wrong password, and refuses to save even when asked to save anyway", async () => {
    const wrong = { ...draft(), password: "not the password" };
    expect(await testOutcome(wrong)).toEqual({ outcome: "credential_rejected" });

    const created = await kankyo.client.api.instances.$post({ json: { ...wrong, saveAnyway: true } });
    expect(created.status).toBe(422);
    expect(await created.json()).toEqual({ error: "credential_rejected" });
    expect(await (await kankyo.client.api.instances.$get()).json()).toEqual([]);
  });

  it("answers no_authentication when node_exporter serves metrics without asking, and refuses to save", async () => {
    host.setMode("open");
    expect(await testOutcome(draft())).toEqual({ outcome: "no_authentication" });

    const created = await kankyo.client.api.instances.$post({ json: { ...draft(), saveAnyway: true } });
    expect(created.status).toBe(409);
    expect(await created.json()).toEqual({ error: "no_authentication" });
    expect(await (await kankyo.client.api.instances.$get()).json()).toEqual([]);
  });

  it("answers unexpected_response when the URL answers but isn't node_exporter, and refuses to save", async () => {
    host.setMode("html");
    expect(await testOutcome(draft())).toEqual({ outcome: "unexpected_response" });

    const created = await kankyo.client.api.instances.$post({ json: { ...draft(), saveAnyway: true } });
    expect(created.status).toBe(409);
    expect(await created.json()).toEqual({ error: "unexpected_response" });
    expect(await (await kankyo.client.api.instances.$get()).json()).toEqual([]);
  });

  it("answers unreachable when node_exporter times out or refuses, and saves anyway only when asked", async () => {
    host.setMode("hang");
    expect(await testOutcome(draft())).toEqual({ outcome: "unreachable" });
    const refused = { ...draft(), url: await closedPort() };
    expect(await testOutcome(refused)).toEqual({ outcome: "unreachable" });

    const blocked = await kankyo.client.api.instances.$post({ json: refused });
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toEqual({ error: "unreachable" });

    const created = await kankyo.client.api.instances.$post({ json: { ...refused, saveAnyway: true } });
    expect(created.status).toBe(201);
    expect(((await created.json()) as InstanceView).lastTest.result).toBe("unreachable");
  });

  it("records the new outcomes when an existing Host Instance is tested again", async () => {
    const saved = await kankyo.client.api.instances.$post({ json: draft() });
    const { id } = (await saved.json()) as InstanceView;

    host.setMode("open");
    const retest = await kankyo.client.api.instances[":id"].test.$post({ param: { id } });
    expect(await retest.json()).toMatchObject({ outcome: "no_authentication", instance: { lastTest: { result: "no_authentication" } } });

    host.setMode("html");
    const again = await kankyo.client.api.instances[":id"].test.$post({ param: { id } });
    expect(await again.json()).toMatchObject({ outcome: "unexpected_response", instance: { lastTest: { result: "unexpected_response" } } });
  });
});

describe("saving a Host Instance", () => {
  it("needs a name: Host has no default one", async () => {
    const { name: _, ...unnamed } = draft();
    const created = await kankyo.client.api.instances.$post({ json: unnamed });
    expect(created.status).toBe(400);
    expect(await created.json()).toEqual({ error: "name_required" });

    const blank = await kankyo.client.api.instances.$post({ json: { ...draft(), name: "   " } });
    expect(blank.status).toBe(400);
    expect(await (await kankyo.client.api.instances.$get()).json()).toEqual([]);
  });

  it("creates its Default Widget titled Host, with the Instance's name, and no Actions", async () => {
    const created = await kankyo.client.api.instances.$post({ json: draft() });
    expect(created.status).toBe(201);
    const instance = (await created.json()) as InstanceView;
    expect(instance).toMatchObject({ app: "host", name: "server", actionsEnabled: false, lastTest: { result: "ok" } });

    await kankyo.idle();
    const board = (await (await kankyo.client.api.board.$get()).json()) as BoardResponse;
    expect(board.widgets).toHaveLength(1);
    const [widget] = board.widgets;
    expect(widget).toMatchObject({ title: "Host", instance: { id: instance.id, name: "server", app: "host" }, actions: [] });
    expect(widget!.dataPoints.map((d) => ("label" in d ? d.label : d.key))).toEqual([
      "CPU",
      "Memory",
      "Disks",
      "Temperature",
      "Network in",
      "Network out",
      "Uptime",
    ]);
  });

  it("reads node_exporter as kankyo when polling", async () => {
    await kankyo.client.api.instances.$post({ json: draft() });
    await kankyo.idle();
    const polls = host.requests.slice(2);
    expect(polls.length).toBeGreaterThan(0);
    for (const poll of polls) expect(poll.authorization).toBe(`Basic ${Buffer.from(`kankyo:${host.password}`).toString("base64")}`);
    const ok = (await (await kankyo.client.api.board.$get()).json()) as BoardResponse;
    expect(ok.widgets[0]!.status).toBe("ok");
  });

  it("keeps the Credential encrypted and never returns or logs it", async () => {
    const api = kankyo.client.api.instances;
    await api.test.$post({ json: draft() });
    const saved = await api.$post({ json: draft() });
    const { id } = (await saved.json()) as InstanceView;
    await kankyo.idle();
    await kankyo.client.api.board.$get();
    await api[":id"].test.$post({ param: { id } });
    await api[":id"].$get({ param: { id } });
    await api.$get();
    host.setMode("open");
    await api.$post({ json: draft() });
    host.setMode("protected");
    await api.$post({ json: { ...draft(), password: "a wrong password 5be1" } });

    const db = new DatabaseSync(join(kankyo.dir, "data", "kankyo.db"), { readOnly: true });
    const stored = db.prepare("SELECT ciphertext FROM credentials WHERE instance_id = ?").get(id) as { ciphertext: Uint8Array };
    db.close();
    expect(Buffer.from(stored.ciphertext).toString("latin1")).not.toContain(host.password);
    expectNoSecretLeaked(kankyo, [host.password, "a wrong password 5be1", Buffer.from(`kankyo:${host.password}`).toString("base64")]);
  });
});
