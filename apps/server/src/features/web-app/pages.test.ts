import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupCodeFrom, startKankyo, WEB_APP_MARKER, type Harness } from "../../shared/testing/harness.js";

const owner = { username: "owner", password: "correct horse battery staple" };

let kankyo: Harness;
beforeEach(async () => {
  kankyo = await startKankyo();
});
afterEach(async () => {
  await kankyo.close();
});

async function createOwner() {
  const code = setupCodeFrom(kankyo.bootLogs())!;
  await kankyo.client.api.setup.$post({ json: { code, ...owner } });
}

async function page(path: string) {
  const res = await kankyo.request(path);
  const body = await res.text();
  return { status: res.status, location: res.headers.get("location"), webApp: body.includes(WEB_APP_MARKER) };
}

describe("before first run", () => {
  it("serves the first-run page and sends every other page to it", async () => {
    expect(await page("/setup")).toMatchObject({ status: 200, webApp: true });
    expect(await page("/")).toMatchObject({ status: 302, location: "/setup" });
    expect(await page("/login")).toMatchObject({ status: 302, location: "/setup" });
  });
});

describe("without a session", () => {
  beforeEach(createOwner);

  it("serves the login page and sends every other page to it", async () => {
    expect(await page("/login")).toMatchObject({ status: 200, webApp: true });
    expect(await page("/")).toMatchObject({ status: 302, location: "/login" });
    expect(await page("/activity?x=1")).toMatchObject({ status: 302, location: "/login" });
    expect(await page("/setup")).toMatchObject({ status: 302, location: "/login" });
  });

  it("never serves the app's HTML for a protected page", async () => {
    expect((await page("/")).webApp).toBe(false);
  });

  it("refuses every API route except access, setup and login", async () => {
    for (const path of ["/api/me", "/api/board", "/api/anything/else"]) {
      const res = await kankyo.request(path);
      expect(res.status, path).toBe(401);
      expect(await res.json()).toEqual({ error: "unauthenticated" });
    }
    expect((await kankyo.request("/api/access")).status).toBe(200);
  });

  it("serves the app's static assets so the login page can load", async () => {
    const res = await kankyo.request("/assets/app.js");
    expect(res.status).toBe(200);
  });
});

describe("with a session", () => {
  beforeEach(async () => {
    await createOwner();
    await kankyo.client.api.login.$post({ json: owner });
  });

  it("serves the Board and any other page of the app", async () => {
    expect(await page("/")).toMatchObject({ status: 200, webApp: true });
    expect(await page("/activity")).toMatchObject({ status: 200, webApp: true });
  });

  it("sends the login and first-run pages to the Board", async () => {
    expect(await page("/login")).toMatchObject({ status: 302, location: "/" });
    expect(await page("/setup")).toMatchObject({ status: 302, location: "/" });
  });

  it("answers an unknown API route with 404", async () => {
    expect((await kankyo.request("/api/anything/else")).status).toBe(404);
  });

  it("stops serving pages once logged out", async () => {
    await kankyo.client.api.logout.$post();
    expect(await page("/")).toMatchObject({ status: 302, location: "/login" });
  });
});

describe("after the web app is rebuilt", () => {
  it("serves the new index.html without a restart, so it never points at assets that are gone", async () => {
    await page("/setup");
    await writeFile(join(kankyo.dir, "web", "index.html"), `<!doctype html>${WEB_APP_MARKER}<script src="/assets/new.js"></script>`);

    const res = await kankyo.request("/setup");
    expect(await res.text()).toContain("/assets/new.js");
  });
});

describe("the theme boot script", () => {
  it("is served to anyone as JavaScript, before first run and without a session, and sets no cookie", async () => {
    for (const stage of ["before first run", "without a session"]) {
      if (stage === "without a session") await createOwner();
      const res = await kankyo.request("/theme.js");
      expect(res.status, stage).toBe(200);
      expect(res.headers.get("content-type"), stage).toMatch(/^text\/javascript/);
      expect(res.headers.get("set-cookie"), stage).toBeNull();
    }
  });

  it("has no server side: no API route stores a theme", async () => {
    await createOwner();
    await kankyo.client.api.login.$post({ json: owner });
    const res = await kankyo.request("/api/theme", { method: "PUT", body: "dark" });
    expect(res.status).toBe(404);
  });
});
