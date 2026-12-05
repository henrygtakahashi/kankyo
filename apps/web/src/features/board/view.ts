import type { BoardWidget, Status, StatusValue } from "@kankyo/core";
import { appName } from "@kankyo/core";

/**
 * What the Pi-hole Widget draws. Built from the Board response by widgetView(); the design
 * preview builds it from synthetic data.
 */
export type { Status };

export type Blocking =
  | { state: "enabled" }
  | { state: "disabled" }
  | { state: "paused"; remainingSeconds: number }
  | { state: "unknown" };

export interface PiholeWidgetView {
  title: string;
  instanceName: string;
  app: string;
  status: Status;
  pollSeconds: number;
  /** When the Snapshot was taken (ms since epoch); undefined when there is none yet. */
  takenAt: number | undefined;
  snapshot: { queriesTotal: number; percentBlocked: number; blocking: Blocking } | undefined;
  actionsEnabled: boolean;
}

function blockingFrom(value: unknown, ageSeconds: number): Blocking {
  const status = value as StatusValue | null;
  switch (status?.value) {
    case "enabled":
      return { state: "enabled" };
    case "disabled":
      return { state: "disabled" };
    case "paused":
      // The time left when Pi-hole was read, counted down since.
      return { state: "paused", remainingSeconds: Math.max(0, (status.remainingSeconds ?? 0) - ageSeconds) };
    default:
      return { state: "unknown" };
  }
}

/** A Board Widget as the Pi-hole Widget draws it, at the time `now` (ms). */
export function widgetView(widget: BoardWidget, now: number): PiholeWidgetView {
  const takenAt = widget.snapshotTakenAt === null ? undefined : widget.snapshotTakenAt * 1000;
  const value = (key: string) => widget.dataPoints.find((d) => d.key === key)?.value ?? null;
  const queries = value("queries_total");
  const percent = value("percent_blocked");
  const blocking = blockingFrom(value("blocking_status"), takenAt === undefined ? 0 : (now - takenAt) / 1000);
  return {
    title: widget.title,
    instanceName: widget.instance.name,
    app: appName(widget.instance.app),
    status: widget.status,
    pollSeconds: widget.pollSeconds,
    takenAt,
    snapshot:
      typeof queries === "number" && typeof percent === "number" ? { queriesTotal: queries, percentBlocked: percent, blocking } : undefined,
    actionsEnabled: widget.instance.actionsEnabled,
  };
}
