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

/**
 * A Widget entry whose key the current declaration no longer has (ADR-0011): shown as a
 * removable "no longer available" placeholder; an Action placeholder can never run.
 */
export interface BoardPlaceholder {
  key: string;
  /** The entry's place in the Widget, used to remove it. */
  position: number;
  placeholder: true;
}

/** A Data point on a Widget, resolved against the current declaration. */
export interface DeclaredDataPoint {
  key: string;
  label: string;
  kind: ValueKind;
  unit?: string;
  display: Display;
  /** From the last Snapshot; null when there is none yet. */
  value: DataPointValue | null;
}

export interface DeclaredAction {
  key: string;
  label: string;
  risk: RiskLevel;
}

export type BoardDataPoint = DeclaredDataPoint | BoardPlaceholder;
export type BoardAction = DeclaredAction | BoardPlaceholder;

/** Why an Instance is down, when it is more than no answer. */
export type StatusDetail = "certificate_changed";

export interface BoardWidget {
  id: string;
  title: string;
  placement: Placement;
  instance: { id: string; name: string; app: AppKey; actionsEnabled: boolean };
  status: Status;
  /** Set when the Status has a more precise reason, such as a pinned certificate that changed. */
  statusDetail: StatusDetail | null;
  /** The Integration's poll interval, the span of the age line. */
  pollSeconds: number;
  /** When the last Snapshot was taken, in Unix milliseconds; null when there is none yet. */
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

/** One Instance's live Status, as the poller sees it now. */
export interface InstanceStatus {
  instanceId: string;
  status: Status;
  statusDetail: StatusDetail | null;
  /** When the last Snapshot was taken, in Unix milliseconds; null when there is none yet. */
  snapshotTakenAt: number | null;
}

/** What GET /api/statuses returns: every Instance's live Status, for the Instance pages. */
export interface StatusesResponse {
  /** The server's time, in Unix milliseconds, so ages are measured against one clock. */
  now: number;
  statuses: InstanceStatus[];
}
