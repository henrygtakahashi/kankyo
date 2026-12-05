import { integrationFor, type BoardDataPoint, type BoardResponse, type BoardWidget } from "@kankyo/core";
import { Hono } from "hono";
import { findInstance } from "../instances/index.js";
import { snapshotOf } from "../polling/index.js";
import type { BoardContext } from "./context.js";
import { listWidgets } from "./store.js";

/**
 * GET /api/board: every Widget with its Instance, Status, Snapshot age and items resolved against
 * the current Capability declaration (ADR-0011). Built from Instance views and Snapshots only, so
 * no Credential or SID can be in it. Ticket 09 turns keys no longer declared into placeholders;
 * until then they are left out.
 */
export function boardRoutes(ctx: BoardContext) {
  return new Hono().get("/", (c) => {
    const widgets: BoardWidget[] = [];
    for (const stored of listWidgets(ctx)) {
      const instance = findInstance(ctx, stored.instanceId);
      if (!instance) continue;
      const declaration = integrationFor(instance.app);
      const snapshot = snapshotOf(ctx, instance.id);
      const dataPoints: BoardDataPoint[] = [];
      for (const { key, display } of stored.dataPoints) {
        const declared = declaration.dataPoints.find((d) => d.key === key);
        if (!declared) continue;
        dataPoints.push({
          key,
          label: declared.label,
          kind: declared.kind,
          ...(declared.unit === undefined ? {} : { unit: declared.unit }),
          display,
          value: snapshot?.values[key] ?? null,
        });
      }
      const actions = stored.actions.flatMap((key) => {
        const declared = declaration.actions.find((a) => a.key === key);
        return declared ? [{ key, label: declared.label, risk: declared.risk }] : [];
      });
      widgets.push({
        id: stored.id,
        title: stored.title,
        placement: stored.placement,
        instance: { id: instance.id, name: instance.name, app: instance.app, actionsEnabled: instance.actionsEnabled },
        status: ctx.statusOf(instance.id),
        pollSeconds: declaration.pollSeconds,
        snapshotTakenAt: snapshot?.takenAt ?? null,
        dataPoints,
        actions,
      });
    }
    const body: BoardResponse = { now: ctx.clock.now(), widgets };
    return c.json(body);
  });
}
