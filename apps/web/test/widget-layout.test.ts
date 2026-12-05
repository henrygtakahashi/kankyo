import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchFirefox } from "./support/firefox.js";
import { servePage } from "./support/serve-page.js";

/**
 * The Pi-hole Widget's states, laid out by a real browser at the Board's widest and narrowest
 * sizes: a changed certificate says so in the age line without making its Widget taller than
 * the other failure states, and its link and the placeholders' Remove are big enough to hit.
 */

let page: string;
let stop: () => void;

beforeAll(async () => {
  ({ url: page, stop } = await servePage("test/widget-layout/index.html"));
}, 60_000);

afterAll(() => stop?.());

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
