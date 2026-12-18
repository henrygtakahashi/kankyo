// @vitest-environment jsdom
import type { BoardResponse, BoardWidget, StatusValue } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveBoard, type BoardActions } from "./live-board";

afterEach(cleanup);

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);

function widget(blocking: StatusValue, over: Partial<BoardWidget> = {}): BoardWidget {
  return {
    id: "i1-widget",
    title: "DNS",
    placement: { x: 0, y: 0, w: 4, h: 2 },
    instance: { id: "i1", name: "Basement Pi-hole", app: "pihole", actionsEnabled: true },
    status: "ok",
    statusDetail: null,
    pollSeconds: 15,
    snapshotTakenAt: NOW - 12_000,
    dataPoints: [
      { key: "blocking_status", label: "Blocking", kind: "status", display: "status_badge", value: blocking },
      { key: "queries_total", label: "Total queries, 24 h", kind: "count", display: "number", value: 812 },
      { key: "percent_blocked", label: "Blocked, 24 h", kind: "percent", unit: "%", display: "number", value: 12.4 },
    ],
    actions: [
      { key: "pause_blocking", label: "Pause blocking", risk: "safe" },
      { key: "resume_blocking", label: "Resume blocking", risk: "safe" },
    ],
    ...over,
  };
}

function show(...widgets: BoardWidget[]) {
  return showWith({}, ...widgets);
}

/** Renders the Board with its Actions wired to a spy, and in the given pending and failed states. */
function showWith(state: Partial<Omit<BoardActions, "run">>, ...widgets: BoardWidget[]) {
  const onRemove = vi.fn();
  const run = vi.fn<BoardActions["run"]>();
  const response: BoardResponse = { now: NOW, widgets };
  render(
    <LiveBoard response={response} now={NOW} onRemove={onRemove} actions={{ run, pending: {}, failures: {}, ...state }} />,
  );
  return Object.assign(within(screen.getByRole("article", { name: "DNS, Basement Pi-hole" })), { onRemove, run });
}

const PAUSES = ["5 min", "15 min", "30 min"];

/** What a screen reader gets from the age words: everything but what is hidden from it. */
function spokenAge(dns: ReturnType<typeof show>): string {
  const words = dns.getByRole("time").previousElementSibling!.cloneNode(true) as HTMLElement;
  for (const hidden of words.querySelectorAll("[aria-hidden=true]")) hidden.remove();
  return words.textContent.replace(/\s+/g, " ").trim();
}

const MIN = 60;
/** A Widget whose last Snapshot is `age` seconds old, in the given Status. */
const failing = (status: BoardWidget["status"], age: number, over: Partial<BoardWidget> = {}) =>
  widget({ value: "enabled" }, { status, snapshotTakenAt: NOW - age * 1000, ...over });

describe("the Board from the server's response", () => {
  it("shows each Widget's three Data points, blocking first", () => {
    const dns = show(widget({ value: "enabled" }));
    expect(dns.getByText("Basement Pi-hole")).toBeTruthy();
    expect(dns.getAllByRole("term").map((t) => t.textContent)).toEqual(["Blocking", "Total queries, 24 h", "Blocked, 24 h"]);
    // Numbers follow the browser's locale: 12.4 or 12,4, with a narrow non-breaking space before the unit.
    const [blocking, queries, percent] = dns.getAllByRole("definition").map((d) => d.textContent);
    expect([blocking, queries]).toEqual(["enabled", "812"]);
    expect(percent).toMatch(/^12[.,]4\u202f%$/);
    expect(screen.getByText(/1 Instance · 1 ok/)).toBeTruthy();
  });

  it("counts a pause down from when the Snapshot was taken", () => {
    // 300 s left when read, 12 s ago.
    const dns = show(widget({ value: "paused", remainingSeconds: 300 }));
    expect(dns.getAllByRole("definition")[0]!.textContent).toBe("paused · 4:48 left");
  });

  it("shows how old the Snapshot is, in full words for screen readers", () => {
    const dns = show(widget({ value: "disabled" }));
    expect(spokenAge(dns)).toBe("updated 12 seconds ago");
  });

  it("offers Pause for 5, 15 and 30 minutes with Actions on, and sends the chosen one", async () => {
    const dns = show(widget({ value: "enabled" }));
    const group = dns.getByRole("group", { name: "Pause blocking for" });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(PAUSES);
    await userEvent.setup().click(within(group).getByRole("button", { name: "15 min" }));
    expect(dns.run).toHaveBeenCalledWith("i1", "pause_blocking", { duration_minutes: 15 });
  });

  it("offers Resume while paused, and sends it", async () => {
    const dns = show(widget({ value: "paused", remainingSeconds: 300 }));
    await userEvent.setup().click(dns.getByRole("button", { name: "Resume" }));
    expect(dns.run).toHaveBeenCalledWith("i1", "resume_blocking", {});
  });

  it("hides every Action button when Actions are switched off", () => {
    const off = widget({ value: "paused", remainingSeconds: 300 });
    const dns = show({ ...off, instance: { ...off.instance, actionsEnabled: false } });
    expect(dns.queryAllByRole("button", { hidden: true })).toEqual([]);
  });

  it("says Actions are off where the Action row would be, with a link to the switch on the Instance's page", () => {
    const off = widget({ value: "enabled" });
    const dns = show({ ...off, instance: { ...off.instance, actionsEnabled: false } });
    const link = dns.getByRole("link", { name: "Allow Actions for Basement Pi-hole" });
    expect(link.textContent).toBe("Allow Actions");
    expect(link.getAttribute("href")).toBe("/instances/i1#actions");
    expect(link.closest("p")?.textContent).toBe("Actions are off. Allow Actions");
  });

  it("says nothing about Actions while they are on", () => {
    const dns = show(widget({ value: "enabled" }));
    expect(dns.queryByText(/Actions are off/)).toBeNull();
  });

  it("waits while an Action is out: the pressed button is busy and none can be pressed again", async () => {
    const dns = showWith({ pending: { i1: 15 } }, widget({ value: "enabled" }));
    for (const name of PAUSES) expect(dns.getByRole("button", { name }).getAttribute("aria-disabled")).toBe("true");
    for (const name of PAUSES) await userEvent.click(dns.getByRole("button", { name }));
    expect(dns.run).not.toHaveBeenCalled();
    expect(dns.getByRole("button", { name: "15 min" }).getAttribute("aria-busy")).toBe("true");
    expect(dns.getByRole("button", { name: "5 min" }).getAttribute("aria-busy")).toBeNull();
  });

  it("says in words when an Action failed, with the reason", () => {
    const dns = showWith({ failures: { i1: "Pause failed: instance unreachable." } }, widget({ value: "enabled" }));
    const said = dns.getByRole("status");
    expect(said.textContent).toBe("Pause failed: instance unreachable.");
    // Still offered: the failure isn't the Status.
    expect(dns.getByRole("button", { name: "5 min" })).toHaveProperty("disabled", false);
  });

  it("after an Action fails as unreachable, shows checking… beside the failure, not the ok from before", () => {
    const dns = showWith({ failures: { i1: "Pause failed: instance unreachable." } }, failing("unknown", 20));
    expect(dns.getByRole("status").textContent).toBe("Pause failed: instance unreachable.");
    expect(spokenAge(dns)).toBe("checking…, last data 20 seconds ago");
    for (const name of PAUSES)
      expect(dns.getByRole("button", { name, description: "Actions wait for the check to finish." })).toHaveProperty("disabled", true);
  });

  it("says when there is no data yet, before the first poll", () => {
    const dns = show(
      widget({ value: "enabled" }, {
        status: "unknown",
        snapshotTakenAt: null,
        dataPoints: widget({ value: "enabled" }).dataPoints.map((d) => ({ ...d, value: null })),
      }),
    );
    expect(dns.getByText("no data yet")).toBeTruthy();
    expect(dns.getAllByRole("definition").map((d) => d.textContent)).toEqual(["unknown", "—", "—"]);
  });
});

describe("a Widget whose Instance isn't ok", () => {
  it.each([
    ["down", "down, last data 4 minutes ago"],
    ["auth_error", "invalid password, last data 4 minutes ago"],
    ["unknown", "checking…, last data 4 minutes ago"],
  ] as const)("keeps its last readings and says %s with the data's age, in full words for screen readers", (status, words) => {
    const dns = show(failing(status, 4 * MIN));
    expect(spokenAge(dns)).toBe(words);
    expect(dns.getAllByRole("definition").map((d) => d.textContent).slice(1, 2)).toEqual(["812"]);
  });

  it("keeps the exact time of the last data on the age words, for when the clock is hidden on narrow screens", () => {
    const dns = show(failing("auth_error", 4 * MIN));
    const clock = dns.getByRole("time");
    expect(clock.previousElementSibling?.getAttribute("title")).toBe(clock.textContent);
  });

  it("says a changed certificate in words, which link to review it on the Instance's page, never trusting it from here", () => {
    const dns = show(failing("down", 4 * MIN, { statusDetail: "certificate_changed" }));
    const review = dns.getByRole("link", { name: "Review certificate for Basement Pi-hole" });
    // The words in the age line are the link: no extra line.
    expect(review.textContent).toBe("certificate changed");
    expect(spokenAge(dns)).toBe("down, certificate changed, last data 4 minutes ago");
    expect(review.getAttribute("href")).toBe("/instances/i1?review=certificate");
    expect(dns.queryByRole("button", { name: /trust/i })).toBeNull();
  });

  it.each([
    ["down", "Actions are unavailable while the Instance is down."],
    ["auth_error", "Actions are unavailable until the password is replaced."],
    ["unknown", "Actions wait for the check to finish."],
  ] as const)("disables every Action button while %s, and says why", (status, reason) => {
    const dns = show(failing(status, 4 * MIN, { snapshotTakenAt: NOW - 240_000 }));
    for (const name of PAUSES) {
      const button = dns.getByRole("button", { name, description: reason });
      expect(button).toHaveProperty("disabled", true);
    }
    expect(dns.getByText(reason)).toBeTruthy();
  });

  it("keeps two Widgets with the same title apart: each is named by its Instance and says its own reason", () => {
    const attic = failing("auth_error", 4 * MIN, { id: "i2-widget", instance: { id: "i2", name: "Attic Pi-hole", app: "pihole", actionsEnabled: true } });
    render(<LiveBoard response={{ now: NOW, widgets: [failing("down", 4 * MIN), attic] }} now={NOW} onRemove={vi.fn()} actions={{ run: vi.fn(), pending: {}, failures: {} }} />);
    const basement = within(screen.getByRole("article", { name: "DNS, Basement Pi-hole" }));
    const atticWidget = within(screen.getByRole("article", { name: "DNS, Attic Pi-hole" }));
    expect(basement.getByRole("button", { name: "5 min", description: "Actions are unavailable while the Instance is down." })).toBeTruthy();
    expect(atticWidget.getByRole("button", { name: "5 min", description: "Actions are unavailable until the password is replaced." })).toBeTruthy();
  });

  it("has no review link when the Instance is down for another reason", () => {
    const dns = show(failing("down", 4 * MIN));
    expect(dns.queryByRole("link", { name: /certificate/i })).toBeNull();
  });
});

describe("entries Kankyō no longer declares", () => {
  const stale = () =>
    widget({ value: "enabled" }, {
      dataPoints: [...widget({ value: "enabled" }).dataPoints, { key: "upstream_latency", position: 3, placeholder: true }],
      actions: [...widget({ value: "enabled" }).actions, { key: "flush_cache", position: 2, placeholder: true }],
    });

  it("shows a Data point placeholder as no longer available, with a control that removes it", async () => {
    const dns = show(stale());
    const placeholder = dns.getByRole("group", { name: "upstream_latency" });
    expect(within(placeholder).getByText("no longer available")).toBeTruthy();
    await userEvent.setup().click(within(placeholder).getByRole("button", { name: "Remove upstream_latency" }));
    expect(dns.onRemove).toHaveBeenCalledWith("i1-widget", "data_point", 3);
  });

  it("never offers an Action placeholder as a button: it can't be clicked or focused, only removed", async () => {
    const dns = show(stale());
    const placeholder = dns.getByRole("group", { name: "flush_cache" });
    expect(within(placeholder).getByText("no longer available")).toBeTruthy();
    // The only control in it is Remove.
    expect(within(placeholder).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Remove flush_cache"]);
    expect(dns.queryByRole("button", { name: "flush_cache" })).toBeNull();
    const focusable = placeholder.querySelectorAll("a, button, input, [tabindex]");
    expect([...focusable].map((el) => el.getAttribute("aria-label"))).toEqual(["Remove flush_cache"]);

    await userEvent.setup().click(within(placeholder).getByRole("button", { name: "Remove flush_cache" }));
    expect(dns.onRemove).toHaveBeenCalledWith("i1-widget", "action", 2);
  });
});
