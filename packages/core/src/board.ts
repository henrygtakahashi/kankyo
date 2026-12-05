import type { AppKey } from "./instances.js";
import type { DataPointValue, Display, RiskLevel, ValueKind } from "./capabilities.js";

/** Kankyō's current view of whether it can reach an Instance (GLOSSARY). Unknown until the first poll. */
export type Status = "ok" | "down" | "auth_error" | "unknown";

/** A Widget's place on the 12-column grid (ADR-0012). */
export interface Placement {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A Data point on a Widget, resolved against the current declaration. */
export interface BoardDataPoint {
  key: string;
  label: string;
  kind: ValueKind;
  unit?: string;
  display: Display;
  /** From the last Snapshot; null when there is none yet. */
  value: DataPointValue | null;
}

export interface BoardAction {
  key: string;
  label: string;
  risk: RiskLevel;
}

export interface BoardWidget {
  id: string;
  title: string;
  placement: Placement;
  instance: { id: string; name: string; app: AppKey; actionsEnabled: boolean };
  status: Status;
  /** The Integration's poll interval, the span of the age line. */
  pollSeconds: number;
  /** When the last Snapshot was taken, in Unix seconds; null when there is none yet. */
  snapshotTakenAt: number | null;
  dataPoints: BoardDataPoint[];
  actions: BoardAction[];
}

/** What GET /api/board returns. Never a Credential or a SID (spec, API contracts). */
export interface BoardResponse {
  /** The server's time, in Unix milliseconds, so ages are measured against one clock. */
  now: number;
  widgets: BoardWidget[];
}
