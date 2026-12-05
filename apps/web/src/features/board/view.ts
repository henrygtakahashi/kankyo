/**
 * Provisional shape of what the Board shows, used by the design preview. The real Board
 * response is defined in @kankyo/core by slice 1 ticket 08; this mirrors the spec's intent.
 */

export type Status = "ok" | "down" | "auth_error" | "unknown";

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
