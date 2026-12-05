// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { PiholeWidget } from "./PiholeWidget";
import type { Blocking, PiholeWidgetView } from "./view";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.UTC(2026, 11, 4, 12, 0, 0);

function view(blocking: Blocking): PiholeWidgetView {
  return {
    title: "DNS",
    instanceName: "Pi-hole",
    app: "pihole",
    status: "ok",
    pollSeconds: 15,
    takenAt: NOW - 12_000,
    snapshot: { queriesTotal: 48213, percentBlocked: 12.4, blocking },
    actionsEnabled: true,
  };
}

const mounted: (() => void)[] = [];
afterEach(() => mounted.splice(0).forEach((unmount) => unmount()));

function render(blocking: Blocking): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<PiholeWidget view={view(blocking)} now={NOW} onPause={() => {}} onResume={() => {}} />));
  mounted.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

/** Every control in the actions row, in order, with what decides its box: tag, class, label. */
function actionsLayout(host: HTMLElement) {
  const row = host.querySelector(".widget-actions")!;
  return [...row.querySelectorAll("button, .resume-slot")].map((el) => ({
    tag: el.tagName,
    className: el.className,
    text: el.textContent,
  }));
}

describe("the actions row when blocking is paused", () => {
  it("keeps the Pause buttons exactly where they were: same controls, same order, Resume slot already there", () => {
    const ok = render({ state: "enabled" });
    const paused = render({ state: "paused", remainingSeconds: 412 });

    expect(actionsLayout(paused)).toEqual(actionsLayout(ok));

    const row = ok.querySelector(".widget-actions")!;
    expect(row.lastElementChild?.classList.contains("resume-slot")).toBe(true);
  });

  it("shows Resume only while paused, and the hidden slot can't be reached", () => {
    const ok = render({ state: "enabled" });
    const paused = render({ state: "paused", remainingSeconds: 412 });

    const hiddenSlot = ok.querySelector<HTMLElement>(".resume-slot")!;
    expect(hiddenSlot.hasAttribute("inert")).toBe(true);
    expect(hiddenSlot.dataset.visible).toBeUndefined();

    const shownSlot = paused.querySelector<HTMLElement>(".resume-slot")!;
    expect(shownSlot.hasAttribute("inert")).toBe(false);
    expect(shownSlot.dataset.visible).toBe("true");
    expect(shownSlot.querySelector("button")?.textContent).toBe("Resume");
  });

  it("hides the empty slot without giving up its box (visibility, never display: none)", () => {
    const css = readFileSync(join(process.cwd(), "apps/web/src/styles.css"), "utf8");
    const slotRules = css.match(/\.resume-slot[^{]*\{[^}]*\}/g) ?? [];

    expect(slotRules.join("\n")).toMatch(/visibility:\s*hidden/);
    expect(slotRules.join("\n")).not.toMatch(/display:\s*none/);
  });
});
