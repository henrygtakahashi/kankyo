// @vitest-environment jsdom
import type { BoardWidget, StatusValue } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PiholeActions, type PiholeActionsProps } from "./pihole-actions";
import { piholeBoardWidget } from "./testing/pihole-board-widget";
import { Widget } from "./widget";

const NOW = Date.UTC(2026, 11, 4, 12, 0, 0);

/** A Pi-hole Widget whose Snapshot is 12 s old, with this blocking state. */
const pihole = (blocking: StatusValue, over: Partial<BoardWidget> = {}) =>
  piholeBoardWidget({ blocking }, { snapshotTakenAt: NOW - 12_000, ...over });

/** Paused with 6:52 left now: 7:04 when Pi-hole was read, 12 s ago. */
const PAUSED: StatusValue = { value: "paused", remainingSeconds: 424 };

afterEach(cleanup);

type Handlers = Omit<PiholeActionsProps, "widget">;

/** A Widget as the Board draws it, with Pi-hole's Actions row. */
function draw(w: BoardWidget, { now = NOW, ...handlers }: Partial<Handlers> & { now?: number } = {}) {
  return <Widget widget={w} now={now} actions={<PiholeActions widget={w} onPause={() => {}} onResume={() => {}} {...handlers} />} />;
}

/** Renders one Widget and returns it, found by its role and name. */
function widget(blocking: StatusValue) {
  const { container } = render(draw(pihole(blocking)));
  return within(within(container).getByRole("article", { name: "DNS, Pi-hole" }));
}

/** Every button of the Widget in document order, reachable or not, by accessible name. */
const buttonOrder = (w: ReturnType<typeof widget>) => w.getAllByRole("button", { hidden: true }).map((b) => b.textContent);

/** True when the element can't be reached: inside an inert subtree. */
const unreachable = (el: HTMLElement) => el.closest("[inert]") !== null;

describe("the actions row when blocking is paused", () => {
  it("keeps the Pause buttons exactly where they were: same buttons, same order, Resume's place already taken", () => {
    const ok = widget({ value: "enabled" });
    const okOrder = buttonOrder(ok);
    cleanup();
    const paused = widget(PAUSED);

    expect(okOrder).toEqual(["5 min", "15 min", "30 min", "Resume"]);
    expect(buttonOrder(paused)).toEqual(okOrder);
    expect(within(paused.getByRole("group", { name: "Pause blocking for" })).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "5 min",
      "15 min",
      "30 min",
    ]);
  });

  it("offers Resume only while paused; otherwise it can't be reached", () => {
    const ok = widget({ value: "enabled" });
    expect(unreachable(ok.getByRole("button", { name: "Resume", hidden: true }))).toBe(true);
    cleanup();

    const paused = widget(PAUSED);
    const resume = paused.getByRole("button", { name: "Resume" });
    expect(unreachable(resume)).toBe(false);
    expect(resume).toHaveProperty("disabled", false);
  });

  it("shows paused blocking first, with the time left in words, not by colour alone", () => {
    const paused = widget(PAUSED);
    const terms = paused.getAllByRole("term").map((t) => t.textContent);
    const definitions = paused.getAllByRole("definition").map((d) => d.textContent);

    expect(terms[0]).toBe("Blocking");
    expect(definitions[0]).toBe("paused · 6:52 left");
  });
});

describe("keyboard focus around an Action", () => {
  const props = (blocking: StatusValue, busy?: 5 | 15 | 30 | "resume") => ({ w: pihole(blocking), busy, onPause: vi.fn(), onResume: vi.fn() });
  const drawn = ({ w, ...handlers }: ReturnType<typeof props> & { failure?: string }) => draw(w, handlers);

  it("keeps focus on the pressed button while it is busy: it stays reachable but can't be pressed again", async () => {
    const { rerender } = render(drawn(props({ value: "enabled" })));
    const five = screen.getByRole("button", { name: "5 min" });
    five.focus();
    const busy = props({ value: "enabled" }, 5);
    rerender(drawn(busy));

    expect(document.activeElement).toBe(five);
    expect(five).toHaveProperty("disabled", false);
    expect(five.getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Enter}");
    expect(busy.onPause).not.toHaveBeenCalled();
  });

  it("keeps focus on the pressed button when the Action fails and the Instance is being checked again", async () => {
    const enabled = { value: "enabled" };
    const checking = (busy?: 5) => ({
      ...props(enabled, busy),
      w: pihole(enabled, { status: "unknown" }),
      failure: "Pause failed: instance unreachable.",
    });
    const { rerender } = render(drawn(props(enabled)));
    const five = screen.getByRole("button", { name: "5 min" });
    five.focus();
    rerender(drawn(props(enabled, 5)));
    // The Board comes back checking… while the Action is still marked out, then the mark clears.
    rerender(drawn(checking(5)));
    const settled = checking();
    rerender(drawn(settled));

    expect(document.activeElement).toBe(five);
    expect(five.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("button", { name: "5 min", description: "Actions wait for the check to finish." })).toBe(five);
    await userEvent.keyboard("{Enter}");
    expect(settled.onPause).not.toHaveBeenCalled();
  });

  it("once focus leaves the Action row, its blocked buttons are out of the Tab order again", async () => {
    const enabled = { value: "enabled" };
    const { rerender } = render(
      <>
        {drawn(props(enabled))}
        <button type="button">after</button>
      </>,
    );
    const five = screen.getByRole("button", { name: "5 min" });
    five.focus();
    rerender(
      <>
        {drawn({ ...props(enabled), w: pihole(enabled, { status: "unknown" }) })}
        <button type="button">after</button>
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "after" }));

    expect(five).toHaveProperty("disabled", true);
  });

  it("moves focus to the first Pause button when Resume goes away after resuming", () => {
    const { rerender } = render(drawn(props(PAUSED)));
    screen.getByRole("button", { name: "Resume" }).focus();
    rerender(drawn(props(PAUSED, "resume")));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Resume" }));
    rerender(drawn(props({ value: "enabled" })));

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "5 min" }));
  });
});

describe("a Widget drawn from its Data points' Displays", () => {
  /** A Widget holding these Data points, in this order, with no App-specific row. */
  const holding = (dataPoints: BoardWidget["dataPoints"], over: Partial<BoardWidget> = {}) =>
    piholeBoardWidget({}, { title: "Mixed", snapshotTakenAt: NOW - 12_000, dataPoints, actions: [], ...over });
  const show = (w: BoardWidget) => {
    render(<Widget widget={w} now={NOW} />);
    return within(screen.getByRole("article", { name: "Mixed, Pi-hole" }));
  };
  /** The 0 to 100 scale under a reading: drawn only, so found as the reading's second part. */
  const scaleOf = (definition: HTMLElement) => definition.children[1] as HTMLElement | undefined;

  it("draws the readings in the order the Widget stores them, each by its Display", () => {
    const mixed = show(
      holding([
        { key: "load", label: "Load", kind: "percent", unit: "%", display: "number", value: 31 },
        { key: "state", label: "State", kind: "status", display: "status_badge", value: { value: "disabled" } },
        { key: "jobs", label: "Jobs", kind: "count", display: "number", value: 1204 },
        {
          key: "disks",
          label: "Names",
          kind: "list",
          unit: "%",
          display: "list",
          value: [
            { label: "/", value: 62 },
            { label: "/srv/data", value: 41.5 },
          ],
        },
      ]),
    );
    expect(mixed.getAllByRole("term").map((t) => t.textContent)).toEqual(["Load", "State", "Jobs", "Names"]);
    const [load, state, jobs, names] = mixed.getAllByRole("definition");
    // Numbers follow the browser's locale: 31.0 or 31,0.
    expect(load!.textContent).toMatch(/^31[.,]0\s?%$/);
    expect(state!.textContent).toBe("disabled");
    expect(jobs!.textContent).toBe(new Intl.NumberFormat().format(1204));
    // Each row: its label, then its value with the unit after a narrow no-break space.
    const rows = within(names!).getAllByRole("listitem").map((i) => i.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^\/ 62[.,]0\u202f%$/);
    expect(rows[1]).toMatch(/^\/srv\/data 41[.,]5\u202f%$/);
  });

  it("gives every percent reading its 0 to 100 scale, whatever the App", () => {
    const two = show(
      holding([
        { key: "cpu", label: "CPU", kind: "percent", unit: "%", display: "number", value: 25 },
        { key: "jobs", label: "Jobs", kind: "count", display: "number", value: 7 },
        { key: "disk", label: "Disk", kind: "percent", unit: "%", display: "number", value: 80 },
      ]),
    );
    const [cpu, jobs, disk] = two.getAllByRole("definition");
    expect((scaleOf(cpu!)?.firstElementChild as HTMLElement).style.transform).toBe("scaleX(0.25)");
    expect((scaleOf(disk!)?.firstElementChild as HTMLElement).style.transform).toBe("scaleX(0.8)");
    expect(scaleOf(jobs!)).toBeUndefined();
  });

  it("draws a reading not read yet as a dash, with no unit and no scale", () => {
    const empty = show(holding([{ key: "cpu", label: "CPU", kind: "percent", unit: "%", display: "number", value: null }]));
    const [cpu] = empty.getAllByRole("definition");
    expect(cpu!.textContent).toBe("—");
    expect(scaleOf(cpu!)).toBeUndefined();
  });

  it("puts a narrow non-breaking space before every unit, drawn and spoken, so the unit never wraps away", () => {
    const units = show(
      holding([
        { key: "load", label: "Load", kind: "percent", unit: "%", display: "number", value: 8.5 },
        { key: "rate", label: "Rate", kind: "count", unit: "req/s", display: "number", value: 12 },
      ]),
    );
    const [load, rate] = units.getAllByRole("definition");
    // Numbers follow the browser's locale: 8.5 or 8,5.
    expect(load!.textContent).toMatch(/^8[.,]5\u202f%$/);
    expect(rate!.textContent).toBe("12\u202freq/s");
  });

  it("has no Actions row of its own: that part belongs to the App", () => {
    const plain = show(holding([{ key: "jobs", label: "Jobs", kind: "count", display: "number", value: 7 }]));
    expect(plain.queryAllByRole("button", { hidden: true })).toEqual([]);
    expect(plain.queryByText(/Actions are off/)).toBeNull();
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

  const at = (age: number) => pihole({ value: "enabled" }, { snapshotTakenAt: NOW - age * 1000 });

  it("sweeps once, smoothly, from the Snapshot's age to full: the clock's ticks don't move it", () => {
    const animate = stubMotion(false);
    const { rerender } = render(draw(at(12)));
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledWith([{ transform: "scaleX(0.8)" }, { transform: "scaleX(1)" }], {
      duration: 3000,
      easing: "linear",
      fill: "forwards",
    });
    rerender(draw(at(12), { now: NOW + 1000 }));
    rerender(draw(at(12), { now: NOW + 2000 }));
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it("starts afresh from empty when a new Snapshot arrives", () => {
    const animate = stubMotion(false);
    const { rerender } = render(draw(at(12)));
    rerender(draw(at(0)));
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
    rerender(draw(at(12), { now: NOW + 1500 }));
    expect(fillOf(container).style.transform).toBe("scaleX(0.9)");
  });
});
