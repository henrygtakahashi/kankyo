// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PiholeWidget } from "./pihole-widget";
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
  return within(within(container).getByRole("article", { name: "DNS, Pi-hole" }));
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

describe("keyboard focus around an Action", () => {
  const props = (blocking: Blocking, busy?: 5 | 15 | 30 | "resume") => ({ view: view(blocking), now: NOW, busy, onPause: vi.fn(), onResume: vi.fn() });

  it("keeps focus on the pressed button while it is busy: it stays reachable but can't be pressed again", async () => {
    const first = props({ state: "enabled" });
    const { rerender } = render(<PiholeWidget {...first} />);
    const five = screen.getByRole("button", { name: "5 min" });
    five.focus();
    const busy = props({ state: "enabled" }, 5);
    rerender(<PiholeWidget {...busy} />);

    expect(document.activeElement).toBe(five);
    expect(five).toHaveProperty("disabled", false);
    expect(five.getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Enter}");
    expect(busy.onPause).not.toHaveBeenCalled();
  });

  it("keeps focus on the pressed button when the Action fails and the Instance is being checked again", async () => {
    const enabled = { state: "enabled" } as const;
    const checking = (busy?: 5) => ({ ...props(enabled, busy), view: { ...view(enabled), status: "unknown" as const }, failure: "Pause failed: instance unreachable." });
    const { rerender } = render(<PiholeWidget {...props(enabled)} />);
    const five = screen.getByRole("button", { name: "5 min" });
    five.focus();
    rerender(<PiholeWidget {...props(enabled, 5)} />);
    // The Board comes back checking… while the Action is still marked out, then the mark clears.
    rerender(<PiholeWidget {...checking(5)} />);
    const settled = checking();
    rerender(<PiholeWidget {...settled} />);

    expect(document.activeElement).toBe(five);
    expect(five.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("button", { name: "5 min", description: "Actions wait for the check to finish." })).toBe(five);
    await userEvent.keyboard("{Enter}");
    expect(settled.onPause).not.toHaveBeenCalled();
  });

  it("once focus leaves the Action row, its blocked buttons are out of the Tab order again", async () => {
    const enabled = { state: "enabled" } as const;
    const { rerender } = render(
      <>
        <PiholeWidget {...props(enabled)} />
        <button type="button">after</button>
      </>,
    );
    const five = screen.getByRole("button", { name: "5 min" });
    five.focus();
    rerender(
      <>
        <PiholeWidget {...props(enabled)} view={{ ...view(enabled), status: "unknown" }} />
        <button type="button">after</button>
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "after" }));

    expect(five).toHaveProperty("disabled", true);
  });

  it("moves focus to the first Pause button when Resume goes away after resuming", () => {
    const { rerender } = render(<PiholeWidget {...props({ state: "paused", remainingSeconds: 412 })} />);
    screen.getByRole("button", { name: "Resume" }).focus();
    rerender(<PiholeWidget {...props({ state: "paused", remainingSeconds: 412 }, "resume")} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Resume" }));
    rerender(<PiholeWidget {...props({ state: "enabled" })} />);

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "5 min" }));
  });
});

describe("the age line's fill", () => {
  /** The fill of the age line: drawn only, so found by its place under the line, beside the clock. */
  const fillOf = (container: HTMLElement) =>
    within(container).getByRole("time").parentElement!.previousElementSibling!.firstElementChild as HTMLElement;

  function stubMotion(reduce: boolean) {
    const animate = vi.fn(() => ({ cancel: vi.fn() }) as unknown as Animation);
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" }));
    HTMLElement.prototype.animate = animate;
    return animate;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  });

  const at = (age: number) => ({ ...view({ state: "enabled" }), takenAt: NOW - age * 1000 });
  const draw = (v: PiholeWidgetView, now = NOW) => <PiholeWidget view={v} now={now} onPause={() => {}} onResume={() => {}} />;

  it("sweeps once, smoothly, from the Snapshot's age to full: the clock's ticks don't move it", () => {
    const animate = stubMotion(false);
    const { rerender } = render(draw(at(12)));
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledWith([{ transform: "scaleX(0.8)" }, { transform: "scaleX(1)" }], {
      duration: 3000,
      easing: "linear",
      fill: "forwards",
    });
    rerender(draw(at(12), NOW + 1000));
    rerender(draw(at(12), NOW + 2000));
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it("starts afresh from empty when a new Snapshot arrives", () => {
    const animate = stubMotion(false);
    const { rerender } = render(draw(at(12)));
    rerender(draw({ ...at(0) }, NOW));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate).toHaveBeenLastCalledWith([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: 15000,
      easing: "linear",
      fill: "forwards",
    });
  });

  it("starts empty, never behind empty, when the Snapshot reads a little newer than the clock", () => {
    const animate = stubMotion(false);
    render(draw(at(-0.8)));
    expect(animate).toHaveBeenCalledWith([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: 15000,
      easing: "linear",
      fill: "forwards",
    });
  });

  it("stays full without moving once the Snapshot is older than the interval", () => {
    const animate = stubMotion(false);
    const { container } = render(draw(at(16)));
    expect(animate).not.toHaveBeenCalled();
    expect(fillOf(container).style.transform).toBe("scaleX(1)");
  });

  it("doesn't sweep when the owner prefers reduced motion: it steps with the clock instead", () => {
    const animate = stubMotion(true);
    const { container, rerender } = render(draw(at(12)));
    expect(animate).not.toHaveBeenCalled();
    expect(fillOf(container).style.transform).toBe("scaleX(0.8)");
    rerender(draw(at(12), NOW + 1500));
    expect(fillOf(container).style.transform).toBe("scaleX(0.9)");
  });
});
