import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { securityHeaders } from "@kankyo/server";
import { Hono } from "hono";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchFirefox } from "./support/firefox.js";

/**
 * The Pi-hole Widget's states, laid out by a real browser at the Board's widest and narrowest
 * sizes: a changed certificate says so in the age line without making its Widget taller than
 * the other failure states, and its link and the placeholders' Remove are big enough to hit.
 */

const web = join(import.meta.dirname, "..");
let out: string;
let page: string;
let stop: () => void;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), "kankyo-widget-layout-"));
  await build({
    configFile: join(web, "vite.config.ts"),
    root: web,
    logLevel: "error",
    build: { outDir: out, emptyOutDir: true, sourcemap: false, rollupOptions: { input: join(web, "test/widget-layout/index.html") } },
  });
  const app = new Hono().use(securityHeaders).use("*", serveStatic({ root: out }));
  const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 });
  await new Promise((ok) => server.once("listening", ok));
  page = `http://localhost:${(server.address() as AddressInfo).port}/test/widget-layout/index.html`;
  stop = () => server.close();
}, 60_000);

afterAll(() => {
  stop?.();
  rmSync(out, { recursive: true, force: true });
});

interface Measured {
  heights: Record<string, number>;
  link: { name: string | null; text: string; width: number; height: number; lines: number } | null;
  removes: { name: string | null; width: number; height: number }[];
  overflow: string[];
}

const measure = `(() => {
  const widgets = [...document.querySelectorAll("article")];
  const heights = Object.fromEntries(widgets.map((a) => [a.querySelector("h2").textContent, a.getBoundingClientRect().height]));
  const overflow = widgets.filter((a) => a.scrollWidth > a.clientWidth).map((a) => a.querySelector("h2").textContent);
  // Found by role and accessible name.
  const link = [...document.querySelectorAll("a")].find((a) => a.getAttribute("aria-label") === "Review certificate for Basement Pi-hole");
  const hit = (el) => {
    const box = el.getBoundingClientRect();
    const after = getComputedStyle(el, "::after");
    const extra = after.position === "absolute" ? parseFloat(after.height) : 0;
    return { width: box.width, height: Math.max(box.height, extra) };
  };
  const lineOf = (el) => el.parentElement.getClientRects().length;
  return {
    heights,
    overflow,
    link: link ? { name: link.getAttribute("aria-label"), text: link.textContent, ...hit(link), lines: link.getClientRects().length } : null,
    removes: [...document.querySelectorAll("button")]
      .filter((b) => (b.getAttribute("aria-label") ?? "").startsWith("Remove "))
      .map((b) => ({ name: b.getAttribute("aria-label"), ...hit(b) })),
  };
})()`;

describe.each([
  [1440, 900],
  [360, 780],
])("the Pi-hole Widget at %ipx", (width, height) => {
  let measured: Measured;
  beforeAll(async () => {
    const firefox = await launchFirefox(width, height);
    try {
      await firefox.go(page);
      await firefox.waitFor("document.body.hasAttribute('data-ready') && document.querySelectorAll('article').length === 6");
      measured = await firefox.js<Measured>(measure);
    } finally {
      firefox.close();
    }
  }, 60_000);

  it("is no taller with a changed certificate than in the other failure states", () => {
    const { heights } = measured;
    const others = Math.max(heights.down!, heights["invalid password"]!, heights.checking!);
    expect(heights["certificate changed"]).toBeCloseTo(others, 0);
    expect(measured.overflow).toEqual([]);
  });

  it("links the words \"certificate changed\", with a target of at least 24 by 24 px", () => {
    expect(measured.link).toMatchObject({ name: "Review certificate for Basement Pi-hole", text: "certificate changed", lines: 1 });
    expect(measured.link!.width).toBeGreaterThanOrEqual(24);
    expect(measured.link!.height).toBeGreaterThanOrEqual(24);
  });

  it("gives each placeholder's Remove a target of at least 24 by 24 px", () => {
    expect(measured.removes.map((r) => r.name)).toEqual(["Remove upstream_latency", "Remove flush_cache"]);
    for (const r of measured.removes) {
      expect(r.width).toBeGreaterThanOrEqual(24);
      expect(r.height).toBeGreaterThanOrEqual(24);
    }
  });
});
