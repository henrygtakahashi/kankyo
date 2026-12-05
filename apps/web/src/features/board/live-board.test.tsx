// @vitest-environment jsdom
import type { BoardResponse, BoardWidget, StatusValue } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LiveBoard } from "./live-board";

afterEach(cleanup);

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);

function widget(blocking: StatusValue, over: Partial<BoardWidget> = {}): BoardWidget {
  return {
    id: "w1",
    title: "DNS",
    placement: { x: 0, y: 0, w: 4, h: 2 },
    instance: { id: "i1", name: "Basement Pi-hole", app: "pihole", actionsEnabled: true },
    status: "ok",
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
  const response: BoardResponse = { now: NOW, widgets };
  render(<LiveBoard response={response} now={NOW} />);
  return within(screen.getByRole("article", { name: "DNS" }));
}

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
