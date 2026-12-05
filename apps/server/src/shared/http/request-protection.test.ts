import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ORIGIN, setupCodeFrom, startKankyo, type Harness } from "../testing/harness.js";

/** CSRF: every state-changing route checks the request comes from the configured origin; CORS is closed. */

const owner = { username: "owner", password: "correct horse battery staple" };
const json = (body: unknown, origin?: string) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
  body: JSON.stringify(body),
});

let kankyo: Harness;
beforeEach(async () => {
  kankyo = await startKankyo();
  const code = setupCodeFrom(kankyo.bootLogs())!;
  await kankyo.client.api.setup.$post({ json: { code, ...owner } });
});
afterEach(async () => {
  await kankyo.close();
});

describe("cross-origin state-changing requests", () => {
  it("refuses a login posted from another origin", async () => {
    const res = await kankyo.request("/api/login", json(owner, "http://evil.example"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "cross_origin" });
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("refuses one with no Origin header at all", async () => {
    const res = await kankyo.newBrowser({ sendOrigin: false }).request("/api/login", json(owner));
    expect(res.status).toBe(403);
  });

  it("refuses a look-alike origin (another scheme, port or host)", async () => {
    for (const origin of ["https://localhost", "http://localhost:8080", "http://localhost.evil.example", "null"]) {
      expect((await kankyo.request("/api/login", json(owner, origin))).status, origin).toBe(403);
    }
  });

  it("refuses session routes from another origin even with a valid session cookie", async () => {
    await kankyo.client.api.login.$post({ json: owner });
    const evil = { origin: "http://evil.example" };

    expect((await kankyo.request("/api/logout", { method: "POST", headers: evil })).status).toBe(403);
    expect((await kankyo.request("/api/sessions/others", { method: "DELETE", headers: evil })).status).toBe(403);
    expect((await kankyo.client.api.me.$get()).status).toBe(200);
  });

  it("accepts the same request from the configured origin", async () => {
    expect((await kankyo.request("/api/login", json(owner, ORIGIN))).status).toBe(204);
  });

  it("does not check reads, which change nothing", async () => {
    expect((await kankyo.request("/api/access", { headers: { origin: "http://evil.example" } })).status).toBe(200);
  });
});

describe("CORS", () => {
  it("is closed: a preflight from another origin gets no permission", async () => {
    const res = await kankyo.request("/api/login", {
      method: "OPTIONS",
      headers: {
        origin: "http://evil.example",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });

  it("is closed: no response grants another origin access", async () => {
    await kankyo.request("/api/access", { headers: { origin: "http://evil.example" } });
    await kankyo.client.api.login.$post({ json: owner });
    for (const r of kankyo.responses) expect(r.headers.get("access-control-allow-origin")).toBeNull();
  });
});
