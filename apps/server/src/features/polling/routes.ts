import type { Status, StatusDetail, StatusesResponse } from "@kankyo/core";
import { Hono } from "hono";
import { listInstances, type InstancesContext } from "../instances/index.js";
import { snapshotOf } from "./snapshots.js";

/** InstancesContext plus the poller's Status of each Instance. */
export interface StatusesContext extends InstancesContext {
  statusOf: (instanceId: string) => { status: Status; detail: StatusDetail | null };
}

/** GET /api/statuses: every Instance's live Status and its last Snapshot's time, read-only. */
export function statusRoutes(ctx: StatusesContext) {
  return new Hono().get("/", (c) => {
    const body: StatusesResponse = {
      now: ctx.clock.now(),
      statuses: listInstances(ctx).map((instance) => {
        const { status, detail } = ctx.statusOf(instance.id);
        return { instanceId: instance.id, status, statusDetail: detail, snapshotTakenAt: snapshotOf(ctx, instance.id)?.takenAt ?? null };
      }),
    };
    return c.json(body);
  });
}
