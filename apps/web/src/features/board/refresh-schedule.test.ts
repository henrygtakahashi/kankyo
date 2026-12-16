import type { BoardResponse, BoardWidget, Status } from "@kankyo/core";
import { describe, expect, it } from "vitest";
import { nextRefreshIn } from "./refresh-schedule";

const NOW = Date.UTC(2026, 11, 15, 22, 10, 0);

/** A Widget whose last Snapshot is `age` seconds old (null: none yet), polled every 15 s. */
function widget(age: number | null, status: Status = "ok"): BoardWidget {
  return {
    id: "i1-widget",
    title: "DNS",
    placement: { x: 0, y: 0, w: 4, h: 2 },
    instance: { id: "i1", name: "Basement Pi-hole", app: "pihole", actionsEnabled: true },
    status,
    statusDetail: null,
    pollSeconds: 15,
    snapshotTakenAt: age === null ? null : NOW - age * 1000,
    dataPoints: [],
    actions: [],
  };
}

const board = (...widgets: BoardWidget[]): BoardResponse => ({ now: NOW, widgets });

describe("when the Board asks the server again", () => {
  it("asks right after the next Snapshot is due, not up to 5 s later", () => {
    // 12 s old, polled every 15 s: due in 3 s, plus a quarter second for the read.
    expect(nextRefreshIn(board(widget(12)), NOW)).toBe(3250);
  });

  it("aims to the millisecond for a Snapshot taken part way through a second", () => {
    expect(nextRefreshIn(board(widget(12.4)), NOW)).toBe(2850);
  });

  it("never waits longer than the usual 5 s", () => {
    expect(nextRefreshIn(board(widget(2)), NOW)).toBe(5000);
  });

  it("asks every half second while a due Snapshot hasn't arrived yet", () => {
    expect(nextRefreshIn(board(widget(15.5)), NOW)).toBe(500);
    expect(nextRefreshIn(board(widget(19)), NOW)).toBe(500);
  });

  it("goes back to every 5 s once a Snapshot is well overdue, so a slow Instance isn't hammered", () => {
    expect(nextRefreshIn(board(widget(21)), NOW)).toBe(5000);
  });

  it("follows the Widget whose Snapshot is due first", () => {
    expect(nextRefreshIn(board(widget(4), widget(13)), NOW)).toBe(2250);
  });

  it("waits the usual 5 s for Instances that aren't ok or have no data yet", () => {
    expect(nextRefreshIn(board(widget(14, "down"), widget(14, "unknown"), widget(null)), NOW)).toBe(5000);
    expect(nextRefreshIn(board(), NOW)).toBe(5000);
  });
});
