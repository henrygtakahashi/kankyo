import type { DataPointValues } from "@kankyo/core";
import type { AppContext } from "../../shared/context.js";

/** An Instance's most recent successful read, with when it was taken (Unix milliseconds). */
export interface Snapshot {
  values: DataPointValues;
  takenAt: number;
}

/** Overwrites the Instance's Snapshot: only the latest one is kept (spec, no history). */
export function saveSnapshot(ctx: AppContext, instanceId: string, snapshot: Snapshot): void {
  ctx.db
    .prepare(
      `INSERT INTO snapshots (instance_id, data_json, taken_at) VALUES (?, ?, ?)
       ON CONFLICT (instance_id) DO UPDATE SET data_json = excluded.data_json, taken_at = excluded.taken_at`,
    )
    .run(instanceId, JSON.stringify(snapshot.values), snapshot.takenAt);
}

export function snapshotOf(ctx: AppContext, instanceId: string): Snapshot | undefined {
  const row = ctx.db.prepare("SELECT data_json, taken_at FROM snapshots WHERE instance_id = ?").get(instanceId) as
    | { data_json: string; taken_at: number }
    | undefined;
  return row && { values: JSON.parse(row.data_json) as DataPointValues, takenAt: row.taken_at };
}
