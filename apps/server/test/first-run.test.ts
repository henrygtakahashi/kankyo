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
