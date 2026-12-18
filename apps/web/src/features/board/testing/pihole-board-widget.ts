import type { BoardWidget, StatusValue } from "@kankyo/core";

/** Pi-hole's readings in a Snapshot; null for one not read yet. */
export interface PiholeReadings {
  blocking: StatusValue | null;
  queriesTotal: number | null;
  percentBlocked: number | null;
}

/**
 * A Pi-hole Widget as GET /api/board returns it, for tests, the layout page, the CSP gallery and
 * the design preview: its Default Widget with the current declaration's labels, kinds and units.
 */
export function piholeBoardWidget(
  readings: Partial<PiholeReadings> = {},
  over: Partial<Omit<BoardWidget, "instance">> & { instance?: Partial<BoardWidget["instance"]> } = {},
): BoardWidget {
  const { blocking = { value: "enabled" }, queriesTotal = 48213, percentBlocked = 12.4 } = readings;
  const { instance, ...rest } = over;
  return {
    id: "i1-widget",
    title: "DNS",
    placement: { x: 0, y: 0, w: 4, h: 2 },
    status: "ok",
    statusDetail: null,
    pollSeconds: 15,
    snapshotTakenAt: null,
    dataPoints: [
      { key: "blocking_status", label: "Blocking", kind: "status", display: "status_badge", value: blocking },
      { key: "queries_total", label: "Total queries, 24 h", kind: "count", display: "number", value: queriesTotal },
      { key: "percent_blocked", label: "Blocked, 24 h", kind: "percent", unit: "%", display: "number", value: percentBlocked },
    ],
    actions: [
      { key: "pause_blocking", label: "Pause blocking", risk: "safe" },
      { key: "resume_blocking", label: "Resume blocking", risk: "safe" },
    ],
    ...rest,
    instance: { id: "i1", name: "Pi-hole", app: "pihole", actionsEnabled: true, ...instance },
  };
}
