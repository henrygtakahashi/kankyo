import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupCodeFrom, startKankyo, type Harness } from "./support/harness.js";

const owner = { username: "owner", password: "correct horse battery staple" };

let kankyo: Harness;
beforeEach(async () => {
  kankyo = await startKankyo();
  const code = setupCodeFrom(kankyo.bootLogs())!;
  await kankyo.client.api.setup.$post({ json: { code, ...owner } });
});
afterEach(async () => {
  await kankyo.close();
});

function sessionCookie(res: Response): { token: string; attributes: string[] } | undefined {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith("kankyo_session="));
  if (!raw) return undefined;
  const [pair, ...attributes] = raw.split(";").map((p) => p.trim());
  return { token: pair!.slice("kankyo_session=".length), attributes: attributes.map((a) => a.toLowerCase()) };
}

describe("logout", () => {
  it("deletes the session on the server, so the old cookie is useless afterwards", async () => {
    const login = await kankyo.client.api.login.$post({ json: owner });
    const { token } = sessionCookie(login)!;

    const res = await kankyo.client.api.logout.$post();

    expect(res.status).toBe(204);
    const cleared = res.headers.getSetCookie().find((c) => c.startsWith("kankyo_session="));
    expect(cleared).toMatch(/max-age=0/i);
    expect((await kankyo.client.api.me.$get()).status).toBe(401);

    // A copy of the cookie kept elsewhere (a stolen one, say) no longer works either.
    const replay = await kankyo.newBrowser().request("/api/me", { headers: { cookie: `kankyo_session=${token}` } });
    expect(replay.status).toBe(401);
  });

  it("needs a session", async () => {
    expect((await kankyo.client.api.logout.$post()).status).toBe(401);
  });
});

describe("login", () => {
  it("sets an HttpOnly, Secure, SameSite=Strict session cookie and lets the owner in", async () => {
    const res = await kankyo.client.api.login.$post({ json: owner });

    expect(res.status).toBe(204);
    const cookie = sessionCookie(res)!;
    expect(cookie.token.length).toBeGreaterThanOrEqual(43);
    expect(cookie.attributes).toEqual(expect.arrayContaining(["httponly", "secure", "samesite=strict", "path=/"]));

    const me = await kankyo.client.api.me.$get();
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual({ username: "owner" });
  });

  it("refuses a wrong password or an unknown username the same way, without a cookie", async () => {
    const wrongPassword = await kankyo.client.api.login.$post({ json: { ...owner, password: "not the password" } });
    const unknownUser = await kankyo.client.api.login.$post({ json: { ...owner, username: "someone" } });

    for (const res of [wrongPassword, unknownUser]) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "invalid_credentials" });
      expect(sessionCookie(res)).toBeUndefined();
    }
    expect((await kankyo.client.api.me.$get()).status).toBe(401);
  });

  it("stores only the token's hash, never the token itself", async () => {
    const res = await kankyo.client.api.login.$post({ json: owner });
    const { token } = sessionCookie(res)!;
    await kankyo.restart(); // flushes SQLite's write-ahead log into the database file

    const dataDir = join(kankyo.dir, "data");
    for (const file of await readdir(dataDir)) {
      const bytes = await readFile(join(dataDir, file));
      expect(bytes.includes(token), `token found in ${file}`).toBe(false);
    }
    // The session survived the restart, so it was stored, as a hash.
    expect((await kankyo.client.api.me.$get()).status).toBe(200);
  });
});
