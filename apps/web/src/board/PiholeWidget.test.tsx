// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PiholeWidget } from "./PiholeWidget";
import type { Blocking, PiholeWidgetView } from "./view";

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

afterEach(cleanup);

/** Renders one Widget and returns it, found by its role and name. */
function widget(blocking: Blocking) {
  const { container } = render(<PiholeWidget view={view(blocking)} now={NOW} onPause={() => {}} onResume={() => {}} />);
  return within(within(container).getByRole("article", { name: "DNS" }));
}

/** Every button of the Widget in document order, reachable or not, by accessible name. */
const buttonOrder = (w: ReturnType<typeof widget>) => w.getAllByRole("button", { hidden: true }).map((b) => b.textContent);

/** True when the element can't be reached: inside an inert subtree. */
const unreachable = (el: HTMLElement) => el.closest("[inert]") !== null;

describe("the actions row when blocking is paused", () => {
  it("keeps the Pause buttons exactly where they were: same buttons, same order, Resume's place already taken", () => {
    const ok = widget({ state: "enabled" });
    const okOrder = buttonOrder(ok);
    cleanup();
    const paused = widget({ state: "paused", remainingSeconds: 412 });

    expect(okOrder).toEqual(["5 min", "15 min", "30 min", "Resume"]);
    expect(buttonOrder(paused)).toEqual(okOrder);
    expect(within(paused.getByRole("group", { name: "Pause blocking for" })).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "5 min",
      "15 min",
      "30 min",
    ]);
  });

  it("offers Resume only while paused; otherwise it can't be reached", () => {
    const ok = widget({ state: "enabled" });
    expect(unreachable(ok.getByRole("button", { name: "Resume", hidden: true }))).toBe(true);
    cleanup();

    const paused = widget({ state: "paused", remainingSeconds: 412 });
    const resume = paused.getByRole("button", { name: "Resume" });
    expect(unreachable(resume)).toBe(false);
    expect(resume).toHaveProperty("disabled", false);
  });

  it("shows paused blocking first, with the time left in words, not by colour alone", () => {
    const paused = widget({ state: "paused", remainingSeconds: 412 });
    const terms = paused.getAllByRole("term").map((t) => t.textContent);
    const definitions = paused.getAllByRole("definition").map((d) => d.textContent);

    expect(terms[0]).toBe("Blocking");
    expect(definitions[0]).toBe("paused · 6:52 left");
  });
});
