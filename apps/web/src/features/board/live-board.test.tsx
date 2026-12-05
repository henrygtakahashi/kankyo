// @vitest-environment jsdom
import type { BoardResponse, BoardWidget, StatusValue } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveBoard } from "./live-board";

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
    snapshotTakenAt: NOW / 1000 - 12,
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
  const onRemove = vi.fn();
  const response: BoardResponse = { now: NOW, widgets };
  render(<LiveBoard response={response} now={NOW} onRemove={onRemove} />);
  return Object.assign(within(screen.getByRole("article", { name: "DNS" })), { onRemove });
}

const MIN = 60;
/** A Widget whose last Snapshot is `age` seconds old, in the given Status. */
const failing = (status: BoardWidget["status"], age: number, over: Partial<BoardWidget> = {}) =>
  widget({ value: "enabled" }, { status, snapshotTakenAt: NOW / 1000 - age, ...over });

describe("the Board from the server's response", () => {
  it("shows each Widget's three Data points, blocking first", () => {
    const dns = show(widget({ value: "enabled" }));
    expect(dns.getByText("Basement Pi-hole")).toBeTruthy();
    expect(dns.getAllByRole("term").map((t) => t.textContent)).toEqual(["Blocking", "Total queries, 24 h", "Blocked, 24 h"]);
    // Numbers follow the browser's locale: 12.4 or 12,4.
    const [blocking, queries, percent] = dns.getAllByRole("definition").map((d) => d.textContent);
    expect([blocking, queries]).toEqual(["enabled", "812"]);
    expect(percent).toMatch(/^12[.,]4%$/);
    expect(screen.getByText(/1 Instance · 1 ok/)).toBeTruthy();
  });

  it("counts a pause down from when the Snapshot was taken", () => {
    // 300 s left when read, 12 s ago.
    const dns = show(widget({ value: "paused", remainingSeconds: 300 }));
    expect(dns.getAllByRole("definition")[0]!.textContent).toBe("paused · 4:48 left");
  });

  it("shows how old the Snapshot is", () => {
    const dns = show(widget({ value: "disabled" }));
    expect(dns.getByText("updated 12 s ago")).toBeTruthy();
  });

  it("offers no Action yet, even with Actions on: Pause and Resume arrive with their audit trail", () => {
    const dns = show(widget({ value: "enabled" }));
    expect(dns.queryAllByRole("button", { hidden: true })).toEqual([]);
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
    ["down", "down · last data 4 min ago"],
    ["auth_error", "invalid password · last data 4 min ago"],
    ["unknown", "checking… · last data 4 min ago"],
  ] as const)("keeps its last readings and says %s with the data's age", (status, words) => {
    const dns = show(failing(status, 4 * MIN));
    expect(dns.getByText(words)).toBeTruthy();
    expect(dns.getAllByRole("definition").map((d) => d.textContent).slice(1, 2)).toEqual(["812"]);
  });

  it("says a changed certificate in words, which link to review it on the Instance's page, never trusting it from here", () => {
    const dns = show(failing("down", 4 * MIN, { statusDetail: "certificate_changed" }));
    const review = dns.getByRole("link", { name: "Review certificate for Basement Pi-hole" });
    // The words in the age line are the link: no extra line.
    expect(review.textContent).toBe("certificate changed");
    expect(review.parentElement?.textContent).toBe("down · certificate changed · last data 4 min ago");
    expect(review.getAttribute("href")).toBe("/instances/i1?review=certificate");
    expect(dns.queryByRole("button", { name: /trust/i })).toBeNull();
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
