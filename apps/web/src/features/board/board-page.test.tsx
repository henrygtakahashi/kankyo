// @vitest-environment jsdom
import type { BoardResponse, BoardWidget } from "@kankyo/core";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadBoard } from "./board-api";
import { BoardPage } from "./board-page";

vi.mock("./board-api", () => ({ loadBoard: vi.fn(), removePlaceholder: vi.fn(), runAction: vi.fn() }));
vi.mock("../../lib/use-log-out", () => ({ useLogOut: () => async () => {} }));

/** The server's time when the Board first arrived; the browser's clock agrees with it. */
const T0 = Date.UTC(2026, 11, 17, 20, 57, 29);

function board(now: number, snapshotTakenAt: number): BoardResponse {
  const widget: BoardWidget = {
    id: "i1-widget",
    title: "DNS",
    placement: { x: 0, y: 0, w: 4, h: 2 },
    instance: { id: "i1", name: "Pi-hole", app: "pihole", actionsEnabled: false },
    status: "ok",
    statusDetail: null,
    pollSeconds: 15,
    snapshotTakenAt,
    dataPoints: [{ key: "queries_total", label: "Total queries, 24 h", kind: "count", display: "number", value: 812 }],
    actions: [],
  };
  return { now, widgets: [widget] };
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0, toFake: ["setTimeout", "setInterval", "clearTimeout", "clearInterval", "Date"] });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

/** Stands in for the browser's animations, so the sweep each Snapshot starts can be read. */
function stubAnimate() {
  const animate = vi.fn(() => ({ cancel: vi.fn() }) as unknown as Animation);
  HTMLElement.prototype.animate = animate;
  return animate;
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
});

describe("the Board page's age line when a new Snapshot arrives", () => {
  it("measures the new Snapshot against the time the Board answered, not the last second's tick", async () => {
    // 14 s old on arrival: due at T0 + 1 s, so the Board asks again at T0 + 1.25 s, a quarter
    // second after its clock last ticked. The poll started at T0 + 1.2 s and took 50 ms.
    const animate = stubAnimate();
    vi.mocked(loadBoard).mockResolvedValue(board(T0 + 1250, T0 + 1200));
    render(<BoardPage username="owner" initial={board(T0, T0 - 14_000)} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1250);
    });

    expect(loadBoard).toHaveBeenCalledTimes(1);
    // 50 ms into its interval: the sweep starts there, never behind empty.
    expect(animate).toHaveBeenLastCalledWith([{ transform: `scaleX(${0.05 / 15})` }, { transform: "scaleX(1)" }], expect.anything());
  });
});
