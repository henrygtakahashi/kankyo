import { afterEach, describe, expect, it } from "vitest";
import { setupCodeFrom, startKankyo, type Harness, type KankyoOptions } from "../../shared/testing/harness.js";

/**
 * Login rate limiting per client address (spec, user story 11; ADR-0013). The address is the
 * connection's peer, or, when the peer is the trusted proxy, the address the proxy forwarded.
 */

const owner = { username: "owner", password: "correct horse battery staple" };
const wrong = { username: "owner", password: "a wrong guess" };
const LIMIT = 10;
const MINUTE_MS = 60_000;
const CADDY = "172.20.0.2";

let kankyo: Harness;
afterEach(async () => {
  await kankyo.close();
});

async function start(options: KankyoOptions = {}) {
  kankyo = await startKankyo(options);
  const code = setupCodeFrom(kankyo.bootLogs())!;
  await kankyo.client.api.setup.$post({ json: { code, ...owner } });
}

type Browser = ReturnType<Harness["newBrowser"]>;
const failTimes = async (browser: Browser, n: number) => {
  for (let i = 0; i < n; i++) expect((await browser.client.api.login.$post({ json: wrong })).status).toBe(401);
};

describe("login rate limiting, direct connections", () => {
  it(`refuses an address after ${LIMIT} failed logins, even with the right password`, async () => {
    await start();
    const device = kankyo.newBrowser({ address: "192.168.1.50" });
    await failTimes(device, LIMIT);

    const res = await device.client.api.login.$post({ json: owner });

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "rate_limited" });
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await device.client.api.me.$get()).status).toBe(401);
  });

  it("limits each address on its own", async () => {
    await start();
    await failTimes(kankyo.newBrowser({ address: "192.168.1.50" }), LIMIT);

    const other = kankyo.newBrowser({ address: "192.168.1.51" });
    expect((await other.client.api.login.$post({ json: owner })).status).toBe(204);
  });

  it("lets the address try again once the window has passed", async () => {
    await start();
    const device = kankyo.newBrowser({ address: "192.168.1.50" });
    await failTimes(device, LIMIT);
    expect((await device.client.api.login.$post({ json: owner })).status).toBe(429);

    kankyo.clock.advance(15 * MINUTE_MS);
    expect((await device.client.api.login.$post({ json: owner })).status).toBe(204);
  });

  it("ignores a forwarded header from a source that is not the trusted proxy", async () => {
    await start({ trustedProxies: [CADDY] });
    // Another device on the LAN forges a new forwarded address on every attempt.
    for (let i = 0; i < LIMIT; i++) {
      const forged = kankyo.newBrowser({ address: "192.168.1.66", headers: { "x-forwarded-for": `10.9.9.${i}` } });
      expect((await forged.client.api.login.$post({ json: wrong })).status).toBe(401);
    }
    const next = kankyo.newBrowser({ address: "192.168.1.66", headers: { "x-forwarded-for": "10.9.9.200" } });
    expect((await next.client.api.login.$post({ json: owner })).status).toBe(429);
  });

  it("ignores the forwarded header when no proxy is trusted at all", async () => {
    await start();
    for (let i = 0; i < LIMIT; i++) {
      const forged = kankyo.newBrowser({ address: "192.168.1.66", headers: { "x-forwarded-for": `10.9.9.${i}` } });
      await forged.client.api.login.$post({ json: wrong });
    }
    const next = kankyo.newBrowser({ address: "192.168.1.66", headers: { "x-forwarded-for": "10.9.9.200" } });
    expect((await next.client.api.login.$post({ json: owner })).status).toBe(429);
  });
});

describe("login rate limiting behind the trusted proxy", () => {
  it("limits by the forwarded client address, not by the proxy's", async () => {
    await start({ trustedProxies: ["172.20.0.0/16"] });
    const stranger = kankyo.newBrowser({ address: CADDY, headers: { "x-forwarded-for": "192.168.1.66" } });
    await failTimes(stranger, LIMIT);
    expect((await stranger.client.api.login.$post({ json: owner })).status).toBe(429);

    // The owner's phone comes through the same proxy and is not locked out.
    const phone = kankyo.newBrowser({ address: CADDY, headers: { "x-forwarded-for": "10.8.0.2" } });
    expect((await phone.client.api.login.$post({ json: owner })).status).toBe(204);
  });

  it("uses the address the proxy appended, so a client can't prepend a fake one", async () => {
    await start({ trustedProxies: [CADDY] });
    // Caddy appends the real peer to whatever the client sent.
    for (let i = 0; i < LIMIT; i++) {
      const b = kankyo.newBrowser({ address: CADDY, headers: { "x-forwarded-for": `10.9.9.${i}, 192.168.1.66` } });
      await b.client.api.login.$post({ json: wrong });
    }
    const next = kankyo.newBrowser({ address: CADDY, headers: { "x-forwarded-for": "10.9.9.200, 192.168.1.66" } });
    expect((await next.client.api.login.$post({ json: owner })).status).toBe(429);
  });

  it("recognizes the proxy when Node reports it as an IPv4-mapped IPv6 address", async () => {
    await start({ trustedProxies: [CADDY] });
    const stranger = kankyo.newBrowser({ address: `::ffff:${CADDY}`, headers: { "x-forwarded-for": "192.168.1.66" } });
    await failTimes(stranger, LIMIT);
    expect((await stranger.client.api.login.$post({ json: owner })).status).toBe(429);
    const phone = kankyo.newBrowser({ address: `::ffff:${CADDY}`, headers: { "x-forwarded-for": "10.8.0.2" } });
    expect((await phone.client.api.login.$post({ json: owner })).status).toBe(204);
  });
});
