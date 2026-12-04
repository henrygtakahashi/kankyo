import { stat } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupCodeFrom, startKankyo, type Harness } from "./support/harness.js";

let kankyo: Harness;
beforeEach(async () => {
  kankyo = await startKankyo();
});
afterEach(async () => {
  await kankyo.close();
});

describe("first start", () => {
  it("writes a setup code to the log and generates the master key with 0600", async () => {
    expect(setupCodeFrom(kankyo.bootLogs())).toBeDefined();

    const key = await stat(join(kankyo.dir, "keys", "master.key"));
    expect(key.size).toBe(32);
    expect(key.mode & 0o777).toBe(0o600);
  });

  it("generates a new setup code on each restart until setup is done, and keeps the master key", async () => {
    const firstCode = setupCodeFrom(kankyo.bootLogs());
    const keyBefore = await stat(join(kankyo.dir, "keys", "master.key"));

    await kankyo.restart();

    const secondCode = setupCodeFrom(kankyo.bootLogs());
    expect(secondCode).toBeDefined();
    expect(secondCode).not.toBe(firstCode);
    const keyAfter = await stat(join(kankyo.dir, "keys", "master.key"));
    expect(keyAfter.mtimeMs).toBe(keyBefore.mtimeMs);
  });
});

describe("setup", () => {
  const owner = { username: "owner", password: "correct horse battery staple" };

  it("fails without the code from the log, and creates no user", async () => {
    const missing = await kankyo.client.api.setup.$post({ json: { code: "", ...owner } });
    expect(missing.status).toBe(400);

    const wrong = await kankyo.client.api.setup.$post({ json: { code: "AAAA-BBBB-CCCC", ...owner } });
    expect(wrong.status).toBe(403);

    const access = await kankyo.client.api.access.$get();
    expect(await access.json()).toEqual({ setupRequired: true });
  });

  it("checks the code on its own before asking for a username and password", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;

    const wrong = await kankyo.client.api.setup.code.$post({ json: { code: "AAAA-BBBB-CCCC" } });
    expect(wrong.status).toBe(403);
    const right = await kankyo.client.api.setup.code.$post({ json: { code: code.toLowerCase() } });
    expect(right.status).toBe(204);
  });

  it("succeeds with the code from the log", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;

    const res = await kankyo.client.api.setup.$post({ json: { code, ...owner } });

    expect(res.status).toBe(201);
    const access = await kankyo.client.api.access.$get();
    expect(await access.json()).toEqual({ setupRequired: false });
  });

  it("accepts the code only once", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;
    await kankyo.client.api.setup.$post({ json: { code, ...owner } });

    const again = await kankyo.client.api.setup.$post({ json: { code, username: "intruder", password: "another long password" } });

    expect(again.status).toBe(403);
  });

  it("refuses every setup request once a user exists", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;
    await kankyo.client.api.setup.$post({ json: { code, ...owner } });

    const attempts = [
      await kankyo.client.api.setup.code.$post({ json: { code } }),
      await kankyo.client.api.setup.$post({ json: { code, ...owner } }),
      await kankyo.request("/api/setup", { method: "POST", body: "not json" }),
      await kankyo.request("/api/setup"),
      await kankyo.request("/api/setup/anything", { method: "PUT" }),
    ];

    for (const res of attempts) {
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "setup_closed" });
    }
  });

  it("once a user exists, a restart neither generates nor prints a setup code", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;
    await kankyo.client.api.setup.$post({ json: { code, ...owner } });

    await kankyo.restart();

    expect(kankyo.bootLogs().length).toBeGreaterThan(0);
    expect(kankyo.bootLogs().join("\n")).not.toMatch(/setup code/i);
    const res = await kankyo.client.api.setup.$post({ json: { code, ...owner } });
    expect(res.status).toBe(403);
  });

  it("refuses a code from an earlier start", async () => {
    const oldCode = setupCodeFrom(kankyo.bootLogs())!;
    await kankyo.restart();

    const res = await kankyo.client.api.setup.$post({ json: { code: oldCode, ...owner } });

    expect(res.status).toBe(403);
  });
});
