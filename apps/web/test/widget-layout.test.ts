import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchFirefox } from "./support/firefox.js";
import { servePage } from "./support/serve-page.js";

/**
 * The Pi-hole Widget's states, laid out by a real browser at the Board's widest and narrowest
 * sizes: a changed certificate says so in the age line without making its Widget taller than
 * the other failure states, and its link and the placeholders' Remove are big enough to hit.
 * Every failure state's age words stay on one line: where the Widget is too narrow for the long
 * phrase and the clock, they shorten and the clock steps aside (it stays for screen readers).
 * checking… is a dashed muted line, never the failure hatching.
 */

let page: string;
let stop: () => void;

beforeAll(async () => {
  ({ url: page, stop } = await servePage("test/widget-layout/index.html"));
}, 60_000);

afterAll(() => stop?.());

interface Age {
  lines: number;
  /** The words as drawn: text a sighted owner sees, without what only screen readers get. */
  shown: string;
  clockShown: boolean;
  scale: { height: number; borderStyle: string; borderColor: string; hatched: boolean; filled: boolean };
  textColor: string;
  card: string;
}

interface Measured {
  heights: Record<string, number>;
  ages: Record<string, Age>;
  muted: string;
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
  const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const shownText = (root) => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let text = "";
    // Text is shown only if no element between it and the root is collapsed (sr-only clips its children).
    const visible = (el) => { for (; el && el !== root; el = el.parentElement) if (!drawn(el)) return false; return true; };
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (visible(n.parentElement)) text += n.textContent;
    return text.replace(/\\s+/g, " ").trim();
  };
  const ages = Object.fromEntries(widgets.map((a) => {
    const clock = a.querySelector("time");
    const words = clock.previousElementSibling;
    const scale = clock.parentElement.previousElementSibling;
    const fill = scale.firstElementChild;
    const s = getComputedStyle(scale), f = getComputedStyle(fill);
    return [a.querySelector("h2").textContent, {
      lines: Math.round(words.getBoundingClientRect().height / parseFloat(getComputedStyle(words).lineHeight)),
      shown: shownText(words),
      clockShown: drawn(clock),
      scale: { height: scale.getBoundingClientRect().height, borderStyle: s.borderBottomStyle, borderColor: s.borderBottomColor,
        hatched: f.backgroundImage !== "none", filled: f.display !== "none" && fill.getBoundingClientRect().width > 0 },
      textColor: getComputedStyle(words).color,
      card: getComputedStyle(a).backgroundColor,
    }];
  }));
  const probe = document.createElement("span"); probe.style.color = "var(--color-muted)"; document.body.append(probe);
  const muted = getComputedStyle(probe).color; probe.remove();
  return {
    heights,
    ages,
    muted,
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
      await firefox.waitFor("document.body.hasAttribute('data-ready') && document.querySelectorAll('article').length === 10");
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

const luminance = (rgb: string) => {
  const [r, g, b] = rgb.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const FAILURES = ["down", "invalid password", "checking", "certificate changed"];
const LONGEST = FAILURES.map((f) => `${f}, longest age`);

/** What each failure state shows where there's room for the long words and the clock, and where there isn't. */
const LONG = {
  down: "down · last data 4 min ago",
  "invalid password": "invalid password · last data 4 min ago",
  checking: "checking… · last data 4 min ago",
  "certificate changed": "down · certificate changed · last data 4 min ago",
};
const SHORT = {
  down: "down · 4 min ago",
  "invalid password": "invalid password · 4 min ago",
  checking: "checking… · 4 min ago",
  "certificate changed": "certificate changed · 4 min ago",
};

describe.each([
  // A phone: every failure state is short, without the clock.
  [360, 780, { down: false, "invalid password": false, checking: false, "certificate changed": false }],
  // A 4-column Widget at 1440 (about 26rem inside): only the certificate's words are too long.
  [1440, 900, { down: true, "invalid password": true, checking: true, "certificate changed": false }],
] as const)("the age words at %ipx", (width, height, roomy) => {
  let measured: Measured;
  beforeAll(async () => {
    const firefox = await launchFirefox(width, height);
    try {
      await firefox.go(page);
      await firefox.waitFor("document.body.hasAttribute('data-ready') && document.querySelectorAll('article').length === 10");
      measured = await firefox.js<Measured>(measure);
    } finally {
      firefox.close();
    }
  }, 60_000);

  it("stay on one line in every failure state, even with the longest age", () => {
    for (const name of [...FAILURES, ...LONGEST, "ok"]) expect([name, measured.ages[name]!.lines]).toEqual([name, 1]);
  });

  it("shorten and set the clock aside only where the Widget is too narrow, and only in failure states", () => {
    for (const name of FAILURES) {
      const age = measured.ages[name]!;
      const long = roomy[name as keyof typeof roomy];
      expect([name, age.shown, age.clockShown]).toEqual([name, long ? LONG[name as keyof typeof LONG] : SHORT[name as keyof typeof SHORT], long]);
    }
    expect(measured.ages.ok).toMatchObject({ shown: "updated 12 s ago", clockShown: true });
  });

  it("draws checking… as a dashed line in the muted tone, as tall as in ok and down, never the failure hatching", () => {
    const { checking, ok, down } = measured.ages;
    expect(checking!.scale).toMatchObject({ borderStyle: "dashed", hatched: false, filled: false });
    expect(checking!.scale.height).toBeCloseTo(ok!.scale.height, 1);
    expect(checking!.scale.height).toBeCloseTo(down!.scale.height, 1);
    expect(checking!.textColor).toBe(measured.muted);
    expect(checking!.scale.borderColor).toBe(measured.muted);
    expect(contrast(checking!.scale.borderColor, checking!.card)).toBeGreaterThanOrEqual(3);
  });
});

describe("the age fill when a new Snapshot arrives", () => {
  it("snaps back to empty at once instead of sweeping backward", async () => {
    // With motion allowed: under reduced motion the fill never moves smoothly anyway.
    const firefox = await launchFirefox(1440, 900, { reducedMotion: false });
    try {
      await firefox.go(page);
      await firefox.waitFor("document.body.hasAttribute('data-ready') && document.querySelectorAll('article').length === 10");
      const widths = await firefox.js<{ before: number; after: number }>(`(async () => {
        const fill = () => document.querySelector("article").querySelector("time").parentElement.previousElementSibling.firstElementChild;
        const before = fill().getBoundingClientRect().width;
        window.newSnapshot();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return { before, after: fill().getBoundingClientRect().width };
      })()`);
      expect(widths.before).toBeGreaterThan(100);
      expect(widths.after).toBeLessThan(1);
    } finally {
      firefox.close();
    }
  }, 60_000);
});
