import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchFirefox } from "./support/firefox.js";
import { servePage } from "./support/serve-page.js";

/**
 * The top bar, laid out by a real browser at 1440 and 360 px: one row on wide screens, two rows
 * on phones (lockup and Log out, then the nav), nothing overflowing or wrapping, targets big
 * enough to hit, the keyboard order lockup → nav → Log out, and the current page marked by an
 * underline and aria-current without moving anything. Longer labels must still fit.
 */

let page: string;
let stop: () => void;

beforeAll(async () => {
  ({ url: page, stop } = await servePage("test/shell-layout/index.html"));
}, 60_000);

afterAll(() => stop?.());

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}
interface Bar {
  current: string;
  header: Box;
  lockup: Box;
  nav: Box;
  logout: Box;
  links: { name: string; box: Box; current: string | null; underline: string; lines: number }[];
  order: string[];
  lockupLines: number;
  logoutLines: number;
}
interface Measured {
  viewport: number;
  pageOverflows: boolean;
  bars: Bar[];
  focus: { style: string; width: string; offset: string };
  longer: { pageOverflows: boolean; headerFits: boolean; lines: number[]; logoutTop: number; lockupTop: number };
  shortLogoutTop: number;
}

const measure = `(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
  // Lines of text in an element: its text boxes, grouped when they start within 6 px (mixed sizes share a line).
  const lines = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.top).sort((x, y) => x - y);
    return tops.reduce((n, top, i) => (i === 0 || top - tops[i - 1] > 6 ? n + 1 : n), 0);
  };
  const measureBar = (wrap) => {
    const header = wrap.querySelector("header");
    return {
      current: wrap.dataset.current,
      header: box(header),
      lockup: box(header.firstElementChild),
      nav: box(header.querySelector("nav")),
      logout: box([...header.querySelectorAll("button")].find((b) => b.textContent === "Log out")),
      links: [...header.querySelectorAll("nav a")].map((a) => ({
        name: a.textContent, box: box(a), current: a.getAttribute("aria-current"),
        underline: getComputedStyle(a).borderBottomColor, lines: lines(a),
      })),
      order: [...header.querySelectorAll("a, button")].map((el) => el.textContent),
      lockupLines: lines(header.firstElementChild),
      logoutLines: lines([...header.querySelectorAll("button")].find((b) => b.textContent === "Log out")),
    };
  };
  const wraps = [...document.querySelectorAll("[data-current]")];
  const bars = wraps.map(measureBar);
  const pageOverflows = document.documentElement.scrollWidth > innerWidth;

  const link = wraps[0].querySelector("nav a");
  link.focus({ focusVisible: true });
  const f = getComputedStyle(link);
  const focus = { style: f.outlineStyle, width: f.outlineWidth, offset: f.outlineOffset };
  link.blur();

  // Longer labels, as a later slice might add.
  const first = wraps[0];
  const shortLogoutTop = first.querySelector("header button").getBoundingClientRect().top;
  const names = ["Board", "Instances and devices", "Activity and audit log"];
  [...first.querySelectorAll("nav a")].forEach((a, i) => (a.textContent = names[i]));
  const header = first.querySelector("header");
  const longer = {
    pageOverflows: document.documentElement.scrollWidth > innerWidth,
    headerFits: header.getBoundingClientRect().right <= innerWidth && header.scrollWidth <= header.clientWidth,
    lines: [...first.querySelectorAll("nav a")].map(lines),
    logoutTop: first.querySelector("header button").getBoundingClientRect().top,
    lockupTop: header.firstElementChild.getBoundingClientRect().top,
  };
  return { viewport: innerWidth, pageOverflows, bars, focus, longer, shortLogoutTop };
})()`;

const middle = (b: Box) => (b.top + b.bottom) / 2;

describe.each([
  [1440, 900],
  [360, 780],
])("the top bar at %ipx", (width, height) => {
  let m: Measured;
  beforeAll(async () => {
    const firefox = await launchFirefox(width, height);
    try {
      await firefox.go(page);
      await firefox.waitFor("document.body.hasAttribute('data-ready') && document.querySelectorAll('header').length === 3");
      m = await firefox.js<Measured>(measure);
    } finally {
      firefox.close();
    }
  }, 60_000);

  it(width > 640 ? "is one row: lockup, nav and Log out side by side" : "is two rows: lockup and Log out, then the nav", () => {
    for (const bar of m.bars) {
      expect(Math.abs(middle(bar.lockup) - middle(bar.logout))).toBeLessThanOrEqual(2);
      if (width > 640) {
        expect(bar.header.height).toBeCloseTo(48, 0);
        expect(Math.abs(middle(bar.nav) - middle(bar.lockup))).toBeLessThanOrEqual(2);
      } else {
        expect(bar.nav.top).toBeGreaterThanOrEqual(bar.lockup.bottom);
        expect(bar.nav.top).toBeGreaterThanOrEqual(bar.logout.bottom);
      }
    }
  });

  it("overflows nothing, and wraps no label, the lockup and Log out included", () => {
    expect(m.pageOverflows).toBe(false);
    for (const bar of m.bars) {
      expect(bar.header.right).toBeLessThanOrEqual(m.viewport);
      expect(bar.lockupLines).toBe(1);
      expect(bar.logoutLines).toBe(1);
      for (const link of bar.links) expect(link.lines, link.name).toBe(1);
    }
  });

  it("gives every nav item and Log out a target of at least 24 by 24 px", () => {
    for (const bar of m.bars) {
      for (const target of [...bar.links.map((l) => l.box), bar.logout]) {
        expect(target.width).toBeGreaterThanOrEqual(24);
        expect(target.height).toBeGreaterThanOrEqual(24);
      }
    }
  });

  it("is reached by the keyboard in the order nav, then Log out, with a visible focus ring", () => {
    for (const bar of m.bars) expect(bar.order).toEqual(["Board", "Instances", "Activity", "Log out"]);
    expect(m.focus.style).toBe("solid");
    expect(m.focus.width).toBe("2px");
  });

  it("marks the current page with aria-current and an underline, and moves nothing when it changes", () => {
    for (const bar of m.bars) {
      const names = { board: "Board", instances: "Instances", activity: "Activity" } as Record<string, string>;
      for (const link of bar.links) {
        const isCurrent = link.name === names[bar.current];
        expect(link.current).toBe(isCurrent ? "page" : null);
        expect(link.underline === "rgba(0, 0, 0, 0)" || link.underline === "transparent").toBe(!isCurrent);
      }
    }
    const [first, ...rest] = m.bars;
    for (const bar of rest) {
      expect(bar.links.map((l) => [l.box.left, l.box.width])).toEqual(first!.links.map((l) => [l.box.left, l.box.width]));
      expect(bar.header.height).toBe(first!.header.height);
    }
  });

  it("still fits with longer labels: nothing overflows the page, no label wraps, Log out stays put", () => {
    expect(m.longer.pageOverflows).toBe(false);
    expect(m.longer.headerFits).toBe(true);
    expect(m.longer.lines).toEqual([1, 1, 1]);
    expect(m.longer.logoutTop).toBe(m.shortLogoutTop);
  });
});
