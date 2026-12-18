/**
 * Screenshots from the design preview and the Widget states page, in headless Firefox, with no
 * browser-automation package: the test support's own driver and page server.
 *
 *   npx tsx --conditions=source apps/web/scripts/take-screenshots.ts readme docs/screenshots
 *   npx tsx --conditions=source apps/web/scripts/take-screenshots.ts states <folder>
 *
 * `readme` writes the README's three dark screenshots (synthetic data): the Board with many
 * Widgets, the Board on a phone, and the Widget paused. `states` writes the Widget in each of its
 * states at the Board's widest and narrowest, to compare a change against what it looked like.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { launchFirefox, type Firefox } from "../test/support/firefox.js";
import { servePage } from "../test/support/serve-page.js";

const [mode, outArg] = process.argv.slice(2);
if ((mode !== "readme" && mode !== "states") || !outArg) {
  console.error("usage: take-screenshots.ts readme|states <folder>");
  process.exit(2);
}
const out = resolve(outArg);
mkdirSync(out, { recursive: true });

/** The box of the first element matching `selector`, grown by `margin` px on every side. */
async function boxOf(ff: Firefox, selector: string, margin = 0) {
  const box = await ff.js<{ x: number; y: number; width: number; height: number } | null>(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
  })()`);
  if (!box) throw new Error(`nothing matches ${selector}`);
  return { x: box.x - margin, y: box.y - margin, width: box.width + 2 * margin, height: box.height + 2 * margin };
}

async function shoot(ff: Firefox, name: string, clip?: Parameters<Firefox["screenshot"]>[0]) {
  writeFileSync(join(out, name), await ff.screenshot(clip));
  console.log(join(out, name));
}

async function readme() {
  const { url, stop } = await servePage("preview/board.html");
  try {
    const wide = await launchFirefox(1440, 902);
    try {
      await wide.go(`${url}?theme=dark&widget=many`);
      await wide.waitFor("document.fonts.status === 'loaded' && !!document.querySelector('article')");
      // Past the first second, so the age line has started moving as it does when looked at.
      await sleep(1500);
      // The preview's own controls aren't part of the product: the shot starts below them.
      const controls = await boxOf(wide, "[aria-label='Preview controls']");
      await shoot(wide, "board-dark.png", { x: 0, y: controls.height, width: 1440, height: 902 });

      await wide.go(`${url}?theme=dark&widget=paused`);
      await wide.waitFor("document.fonts.status === 'loaded' && !!document.querySelector('article')");
      await sleep(1500);
      await shoot(wide, "widget-paused-dark.png", await boxOf(wide, "article", 16));
    } finally {
      wide.close();
    }

    const phone = await launchFirefox(390, 844);
    try {
      await phone.go(`${url}?theme=dark&widget=ok`);
      await phone.waitFor("document.fonts.status === 'loaded' && !!document.querySelector('article')");
      await sleep(1500);
      const controls = await boxOf(phone, "[aria-label='Preview controls']");
      const article = await boxOf(phone, "article");
      // From below the preview's controls to a little under the Widget.
      await shoot(phone, "board-phone-dark.png", { x: 0, y: controls.height, width: 390, height: article.y + article.height + 16 - controls.height });
    } finally {
      phone.close();
    }
  } finally {
    stop();
  }
}

async function states() {
  const { url, stop } = await servePage("test/widget-layout/index.html");
  try {
    for (const [width, theme] of [
      [1440, "light"],
      [360, "light"],
      [1440, "dark"],
    ] as const) {
      const ff = await launchFirefox(width, 900);
      try {
        await ff.go(url);
        await ff.waitFor("document.body.hasAttribute('data-ready')");
        await ff.js(`(() => { document.documentElement.dataset.theme = ${JSON.stringify(theme)}; return true; })()`);
        // Buttons ease their colours on hover; let them settle after the theme changes.
        await sleep(600);
        const titles = await ff.js<string[]>(`[...document.querySelectorAll("article h2")].map((h) => h.textContent)`);
        for (const [i, title] of titles.entries()) {
          const box = await ff.js<{ x: number; y: number; width: number; height: number }>(`(() => {
            const r = document.querySelectorAll("article")[${i}].getBoundingClientRect();
            return { x: r.x + scrollX - 8, y: r.y + scrollY - 8, width: r.width + 16, height: r.height + 16 };
          })()`);
          await shoot(ff, `${width}-${theme}-${String(i).padStart(2, "0")}-${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`, box);
        }
      } finally {
        ff.close();
      }
    }
  } finally {
    stop();
  }
}

await (mode === "readme" ? readme() : states());
