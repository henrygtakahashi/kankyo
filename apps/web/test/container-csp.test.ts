import { CONTENT_SECURITY_POLICY } from "@kankyo/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchFirefox, type Firefox } from "./support/firefox.js";

/**
 * Opt-in: the CSP check against a running Kankyō container (ticket 11), like the Pi-hole
 * contract test. Set KANKYO_CONTAINER_URL to its address, such as http://localhost:3999 (the
 * container's KANKYO_ORIGIN must be the same), and KANKYO_CONTAINER_PASSWORD to the owner's
 * password to check the signed-in pages too. Skipped otherwise.
 *
 * Behind Caddy's internal CA (https://kankyo.home.arpa), Firefox's fresh profile and Node need
 * to trust its root: set KANKYO_CONTAINER_CA to the root's PEM file, and NODE_USE_SYSTEM_CA=1
 * (or NODE_EXTRA_CA_CERTS to the same file) for Node's fetch.
 */
const base = process.env.KANKYO_CONTAINER_URL;
const password = process.env.KANKYO_CONTAINER_PASSWORD;
const username = process.env.KANKYO_CONTAINER_USERNAME ?? "owner";
const trustCa = process.env.KANKYO_CONTAINER_CA;

describe.skipIf(!base)("the container under its real CSP", () => {
  let firefox: Firefox;
  beforeAll(async () => {
    firefox = await launchFirefox(1200, 900, { trustCa });
  }, 60_000);
  afterAll(() => firefox?.close());

  it("sends the policy Kankyō sends in development, on its pages and its API", async () => {
    for (const path of ["/login", "/api/access"]) {
      const res = await fetch(new URL(path, base));
      expect(res.headers.get("content-security-policy"), path).toBe(CONTENT_SECURITY_POLICY);
    }
  });

  it("renders the login page with no CSP violation", async () => {
    await firefox.go(new URL("/login", base).href);
    await firefox.waitFor("document.querySelector('input[name=password]') !== null");
    expect(await firefox.violations()).toEqual([]);
  });

  it.skipIf(!password)("renders every signed-in page with no CSP violation", async () => {
    await firefox.go(new URL("/login", base).href);
    await firefox.waitFor("document.querySelector('input[name=password]') !== null");
    const status = await firefox.js<number>(
      `fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: ${JSON.stringify(username)}, password: ${JSON.stringify(password)} }) }).then((r) => r.status)`,
    );
    expect(status).toBe(204);
    for (const path of ["/", "/instances", "/instances/new", "/activity"]) {
      await firefox.go(new URL(path, base).href);
      await firefox.waitFor("document.querySelector('main h1') !== null");
      expect(await firefox.violations(), path).toEqual([]);
    }
  });
});
