import type { BoardAction, BoardDataPoint, BoardResponse, BoardWidget } from "@kankyo/core";
import { Hono, type Context } from "hono";
import { findInstance } from "../instances/index.js";
import { snapshotOf } from "../polling/index.js";
import type { BoardContext } from "./context.js";
import { entryKey, listWidgets, removeEntry, widgetInstance } from "./store.js";

/**
 * GET /api/board: every Widget with its Instance, Status, Snapshot age and items resolved against
 * the current Capability declaration (ADR-0011). A key the declaration no longer has comes back
 * as a placeholder in its place, so one stale key never stops the Board from loading. Built from
 * Instance views and Snapshots only, so no Credential or SID can be in it.
 *
 * DELETE /api/board/widgets/:id/data-points/:position (and /actions/:position) removes one
 * placeholder. A declared entry isn't removed here: the Widget editor comes later.
 */
export function boardRoutes(ctx: BoardContext) {
  const remove = (entry: "data_point" | "action") => (c: Context) => {
    const widgetId = c.req.param("id") ?? "";
    const position = Number(c.req.param("position"));
    const instanceId = widgetInstance(ctx, widgetId);
    const key = Number.isInteger(position) && instanceId ? entryKey(ctx, widgetId, entry, position) : undefined;
    const instance = instanceId ? findInstance(ctx, instanceId) : undefined;
    if (key === undefined || !instance) return c.json({ error: "not_found" }, 404);
    const declaration = ctx.integrationFor(instance.app);
    const declared = entry === "data_point" ? declaration.dataPoints.some((d) => d.key === key) : declaration.actions.some((a) => a.key === key);
    if (declared) return c.json({ error: "not_a_placeholder" }, 409);
    removeEntry(ctx, widgetId, entry, position);
    ctx.logger.info("board: placeholder removed", { widgetId, entry, position });
    return c.body(null, 204);
  };

  return new Hono()
    .get("/", (c) => {
      const widgets: BoardWidget[] = [];
      for (const stored of listWidgets(ctx)) {
        const instance = findInstance(ctx, stored.instanceId);
        if (!instance) continue;
        const declaration = ctx.integrationFor(instance.app);
        const snapshot = snapshotOf(ctx, instance.id);
        const dataPoints: BoardDataPoint[] = stored.dataPoints.map(({ key, position, display }) => {
          const declared = declaration.dataPoints.find((d) => d.key === key);
          if (!declared) return { key, position, placeholder: true };
          return {
            key,
            label: declared.label,
            kind: declared.kind,
            ...(declared.unit === undefined ? {} : { unit: declared.unit }),
            display,
            value: snapshot?.values[key] ?? null,
          };
        });
        const actions: BoardAction[] = stored.actions.map(({ key, position }) => {
          const declared = declaration.actions.find((a) => a.key === key);
          return declared ? { key, label: declared.label, risk: declared.risk } : { key, position, placeholder: true };
        });
        const { status, detail } = ctx.statusOf(instance.id);
        widgets.push({
          id: stored.id,
          title: stored.title,
          placement: stored.placement,
          instance: { id: instance.id, name: instance.name, app: instance.app, actionsEnabled: instance.actionsEnabled },
          status,
          statusDetail: detail,
          pollSeconds: declaration.pollSeconds,
          snapshotTakenAt: snapshot?.takenAt ?? null,
          dataPoints,
          actions,
        });
      }
      const body: BoardResponse = { now: ctx.clock.now(), widgets };
      return c.json(body);
    })
    .delete("/widgets/:id/data-points/:position", remove("data_point"))
    .delete("/widgets/:id/actions/:position", remove("action"));
}
