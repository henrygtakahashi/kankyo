import type { BoardWidget, Status, StatusDetail, StatusValue } from "@kankyo/core";

export type { Status, StatusDetail };

/** A Widget entry Kankyō no longer declares, shown as a removable placeholder. */
export interface Placeholder {
  entry: "data_point" | "action";
  key: string;
  position: number;
}

/** The Widget's entries the current declaration no longer has: Data points first, then Actions. */
export function placeholdersOf(widget: BoardWidget): Placeholder[] {
  return [
    ...widget.dataPoints.flatMap((d) => ("placeholder" in d ? [{ entry: "data_point" as const, key: d.key, position: d.position }] : [])),
    ...widget.actions.flatMap((a) => ("placeholder" in a ? [{ entry: "action" as const, key: a.key, position: a.position }] : [])),
  ];
}

/** When the Widget's Snapshot was taken, in ms; undefined when there is none yet. */
export const takenAtOf = (widget: BoardWidget): number | undefined => widget.snapshotTakenAt ?? undefined;

/** Where the Widget's Instance has its page. */
export const instanceHrefOf = (widget: BoardWidget): string => `/instances/${widget.instance.id}`;

/** A status value now: one with time left (a pause) counted down from when it was read. */
export function statusNow(value: StatusValue, ageSeconds: number): StatusValue {
  if (value.remainingSeconds === undefined) return value;
  return { ...value, remainingSeconds: Math.max(0, value.remainingSeconds - ageSeconds) };
}

/** The value of one of the Widget's declared Data points, or null when not read yet. */
export function valueOf(widget: BoardWidget, key: string) {
  const found = widget.dataPoints.find((d) => d.key === key);
  return found && "value" in found ? found.value : null;
}
