import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupCodeFrom, startKankyo, type Harness } from "../testing/harness.js";

/** Every response carries a strict CSP with no third-party sources, and the other security headers. */

const owner = { username: "owner", password: "correct horse battery staple" };

let kankyo: Harness;
beforeEach(async () => {
  kankyo = await startKankyo();
});
afterEach(async () => {
  await kankyo.close();
});

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter((parts) => parts[0])
      .map(([name, ...sources]) => [name!, sources]),
  );
}

/** One of every kind of response the server gives. */
async function everyKindOfResponse() {
  await kankyo.request("/"); // redirect to /setup
  await kankyo.request("/setup"); // page
  await kankyo.request("/assets/app.js"); // built asset
  await kankyo.request("/theme.js"); // other file of the build
  await kankyo.request("/assets/missing.js"); // missing file
  await kankyo.client.api.access.$get(); // JSON
  const code = setupCodeFrom(kankyo.bootLogs())!;
  await kankyo.client.api.setup.$post({ json: { code, ...owner } }); // 201
  await kankyo.client.api.login.$post({ json: { ...owner, password: "wrong guess" } }); // 401
  await kankyo.client.api.login.$post({ json: owner }); // 204 with a cookie
  await kankyo.request("/api/nope"); // API 404
  await kankyo.request("/api/login", { method: "POST", headers: { origin: "http://evil.example" } }); // 403
  await kankyo.request("/api/login", { method: "OPTIONS" }); // preflight
  return kankyo.responses;
}

describe("security headers", () => {
  it("are on every response", async () => {
    const responses = await everyKindOfResponse();
    expect(new Set(responses.map((r) => r.status))).toEqual(new Set([302, 200, 404, 201, 401, 204, 403]));

    for (const { status, headers } of responses) {
      const where = `a ${status} response`;
      expect(headers.get("content-security-policy"), where).toBeTruthy();
      expect(headers.get("x-content-type-options"), where).toBe("nosniff");
      expect(headers.get("referrer-policy"), where).toBe("no-referrer");
      expect(headers.get("x-frame-options"), where).toBe("DENY");
      expect(headers.get("cross-origin-opener-policy"), where).toBe("same-origin");
      expect(headers.get("cross-origin-resource-policy"), where).toBe("same-origin");
      expect(headers.get("permissions-policy"), where).toMatch(/camera=\(\)/);
      expect(headers.get("strict-transport-security"), where).toMatch(/^max-age=\d{8,}/);
    }
  });

  it("include a strict CSP: own origin only, nothing inline, nothing evaluated, no framing", async () => {
    const res = await kankyo.request("/setup");
    const csp = directives(res.headers.get("content-security-policy")!);

    expect(csp.get("default-src")).toEqual(["'none'"]);
    expect(csp.get("script-src")).toEqual(["'self'"]);
    expect(csp.get("style-src")).toEqual(["'self'"]);
    expect(csp.get("connect-src")).toEqual(["'self'"]);
    expect(csp.get("font-src")).toEqual(["'self'"]);
    expect(csp.get("img-src")).toEqual(["'self'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
    expect(csp.get("base-uri")).toEqual(["'none'"]);
    expect(csp.get("form-action")).toEqual(["'self'"]);
    expect(csp.get("object-src") ?? csp.get("default-src")).toEqual(["'none'"]);

    // No third-party source and no escape hatch anywhere in the policy.
    for (const [name, sources] of csp) {
      for (const source of sources) expect(["'self'", "'none'"], `${name} ${source}`).toContain(source);
    }
  });
});
