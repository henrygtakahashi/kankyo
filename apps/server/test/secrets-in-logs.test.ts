import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLogger } from "../src/index.js";
import { setupCodeFrom, startKankyo, type Harness } from "./support/harness.js";

const password = "correct horse battery staple";
const wrongPassword = "Tr0ub4dor&3-not-it";

let kankyo: Harness;
beforeEach(async () => {
  kankyo = await startKankyo();
});
afterEach(async () => {
  await kankyo.close();
});

describe("the password in the logs", () => {
  it("never appears, across first run, failed and successful logins, and logout", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;
    await kankyo.client.api.setup.$post({ json: { code, username: "owner", password: "short" } });
    await kankyo.request("/api/setup", { method: "POST", body: `{"code":"${code}","password":"${password}"`, headers: { "content-type": "application/json" } });
    await kankyo.client.api.setup.$post({ json: { code: "WRONG-CODE-0000", username: "owner", password } });
    await kankyo.client.api.setup.$post({ json: { code, username: "owner", password } });
    await kankyo.client.api.login.$post({ json: { username: "owner", password: wrongPassword } });
    await kankyo.client.api.login.$post({ json: { username: "nobody", password: wrongPassword } });
    const login = await kankyo.client.api.login.$post({ json: { username: "owner", password } });
    const token = login.headers.getSetCookie()[0]!.split(";")[0]!.split("=")[1]!;
    await kankyo.client.api.logout.$post();
    kankyo.restart();

    const log = kankyo.logs.join("\n");
    expect(kankyo.logs.length).toBeGreaterThan(3);
    expect(log).not.toContain(password);
    expect(log).not.toContain(wrongPassword);
    expect(log).not.toContain(token);
  });
});

describe("log out everywhere in the logs", () => {
  it("records how many sessions ended and the device, never a token or cookie value", async () => {
    const code = setupCodeFrom(kankyo.bootLogs())!;
    await kankyo.client.api.setup.$post({ json: { code, username: "owner", password } });
    const tokens: string[] = [];
    const phone = kankyo.newBrowser();
    for (const browser of [phone, kankyo.newBrowser(), kankyo]) {
      const res = await browser.client.api.login.$post({ json: { username: "owner", password } });
      tokens.push(res.headers.getSetCookie()[0]!.split(";")[0]!.split("=")[1]!);
    }

    await kankyo.client.api.sessions.others.$delete();

    const line = kankyo.logs.find((l) => l.includes("log out everywhere"));
    expect(line).toBeDefined();
    expect(JSON.parse(line!.slice(line!.indexOf("{")))).toMatchObject({ ended: 2, device: "web" });
    const log = kankyo.logs.join("\n");
    for (const token of tokens) expect(log).not.toContain(token);
    expect(log).not.toContain("kankyo_session=");
  });
});

describe("the logger", () => {
  it("masks any field that could carry a secret, however deep, and keeps the rest", () => {
    const lines: string[] = [];
    const logger = createLogger((line) => lines.push(line));

    logger.warn("pi-hole: login failed", {
      instance: "Pi-hole",
      password: "hunter2-pihole",
      request: { headers: { authorization: "Bearer abc123", cookie: "kankyo_session=zzz" }, sid: "s1d-value" },
      attempts: [{ token: "t0ken-value" }],
    });

    const line = lines.join("\n");
    for (const secret of ["hunter2-pihole", "abc123", "zzz", "s1d-value", "t0ken-value"]) {
      expect(line).not.toContain(secret);
    }
    expect(line).toContain("Pi-hole");
    expect(line).toContain("pi-hole: login failed");
  });
});
