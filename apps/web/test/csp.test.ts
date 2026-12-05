import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { CONTENT_SECURITY_POLICY, securityHeaders } from "@kankyo/server";
import { Hono } from "hono";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KEY, launchFirefox, type Firefox } from "./support/firefox.js";

/**
 * Every UI component, in a real browser, under the CSP Kankyō really sends (tickets 04 and 05).
 * The gallery is built like production and served through the server's own securityHeaders
 * middleware; any CSP violation, from the page's events or the console, fails the test.
 */

const web = join(import.meta.dirname, "..");
let out: string;
let base: string;
let stop: () => void;
let firefox: Firefox;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), "kankyo-gallery-"));
  await build({
    configFile: join(web, "vite.config.ts"),
    root: web,
    logLevel: "error",
    build: { outDir: out, emptyOutDir: true, sourcemap: false, rollupOptions: { input: join(web, "test/csp/index.html") } },
  });
  const app = new Hono().use(securityHeaders).use("*", serveStatic({ root: out }));
  const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 });
  await new Promise((ok) => server.once("listening", ok));
  base = `http://localhost:${(server.address() as AddressInfo).port}/test/csp/index.html`;
  stop = () => server.close();
  firefox = await launchFirefox();
}, 60_000);

afterAll(() => {
  firefox?.close();
  stop?.();
  rmSync(out, { recursive: true, force: true });
});

describe("every UI component under the real CSP", () => {
  it("is served with the policy Kankyō sends", async () => {
    const res = await fetch(base);
    expect(res.headers.get("content-security-policy")).toBe(CONTENT_SECURITY_POLICY);
  });

  it("the check sees a violation when there is one", async () => {
    await firefox.go(`${base}?canary`);
    await firefox.waitFor("document.querySelector('[data-ready]') !== null");
    const seen = await firefox.violations();
    expect(seen.some((v) => v.includes("style-src"))).toBe(true);
  });

  it("renders and runs with no CSP violation", async () => {
    await firefox.go(base);
    await firefox.waitFor("document.querySelector('[data-ready]') !== null");
    expect(await firefox.violations()).toEqual([]);

    // Everything rendered, found by role and accessible name.
    const present = await firefox.js<Record<string, boolean>>(`(() => {
      const byName = (role, name) => [...document.querySelectorAll(role === "button" ? "button" : "[role=" + role + "], input[type=radio]")]
        .some((el) => (el.getAttribute("aria-label") ?? el.textContent).trim() === name);
      return {
        buttons: ["Primary", "Quiet", "Link", "Action", "Resume", "Log out everywhere"].every((n) => byName("button", n)),
        radios: ["System", "Light", "Dark"].every((n) => byName("radio", n)),
        group: document.querySelector("[role=radiogroup]") !== null,
        switches: document.querySelectorAll("[role=switch]").length === 2,
        alert: document.querySelector("[role=alert]") !== null,
        status: document.querySelector("[role=status]") !== null,
        labels: document.querySelector("label[for=g-name]") !== null,
        article: document.querySelector("article[aria-label]") !== null,
      };
    })()`);
    expect(present).toEqual({
      buttons: true,
      radios: true,
      group: true,
      switches: true,
      alert: true,
      status: true,
      labels: true,
      article: true,
    });

    // Interact the way a person does: the theme switch by pointer and keyboard, then each button.
    await firefox.clickNamed("radio", "Light");
    await firefox.waitFor("document.documentElement.dataset.theme === 'light'");
    await firefox.press(KEY.RIGHT);
    await firefox.waitFor("document.documentElement.dataset.theme === 'dark'");
    for (const name of ["Primary", "Quiet", "Link", "Action", "Resume"]) await firefox.clickNamed("button", name);
    await firefox.clickNamed("button", "Log out everywhere");
    await firefox.waitFor("document.querySelector('[role=status]').textContent === 'Logged out 2 other sessions.'");
    await firefox.clickNamed("textbox", "Name");
    await firefox.press(KEY.TAB, KEY.SPACE);

    // The switch, by pointer and then by keyboard.
    const allowActions = "document.querySelector('[role=switch][aria-label=\"Allow Actions\"]')";
    await firefox.js(`${allowActions}.click()`);
    await firefox.waitFor(`${allowActions}.getAttribute('aria-checked') === 'true'`);
    await firefox.js(`${allowActions}.focus()`);
    await firefox.press(KEY.SPACE);
    await firefox.waitFor(`${allowActions}.getAttribute('aria-checked') === 'false'`);

    // The alert dialog, opened and closed like a person would, last: while open it makes the page inert.
    await firefox.clickNamed("button", "Delete Instance");
    await firefox.waitFor("document.querySelector('[role=alertdialog]') !== null");
    await firefox.clickNamed("button", "Cancel");
    await firefox.waitFor("document.querySelector('[role=alertdialog]') === null");

    expect(await firefox.violations()).toEqual([]);
  });
});
