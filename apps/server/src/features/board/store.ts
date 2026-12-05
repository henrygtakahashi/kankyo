import type { AppKey, Display, Placement } from "@kankyo/core";
import type { AppContext } from "../../shared/context.js";
import type { InstancesContext } from "../instances/index.js";
import { unixSeconds } from "../../shared/clock.js";
import { ulid } from "../../shared/ids.js";

export interface StoredWidget {
  id: string;
  instanceId: string;
  title: string;
  placement: Placement;
  /** Capability keys as stored: plain text, checked against the declaration when read (ADR-0011). */
  dataPoints: { key: string; position: number; display: Display }[];
  actions: { key: string; position: number }[];
}

/**
 * Places an Instance's Default Widget, as its Integration declares it, under every Widget
 * already on the Board, at the left edge.
 */
export function createDefaultWidget(ctx: InstancesContext, instanceId: string, app: AppKey): void {
  const { defaultWidget } = ctx.integrationFor(app);
  const { bottom } = ctx.db.prepare("SELECT COALESCE(MAX(y + h), 0) AS bottom FROM widgets").get() as { bottom: number };
  const id = ulid(ctx.clock);
  ctx.db.exec("BEGIN");
  try {
    ctx.db
      .prepare("INSERT INTO widgets (id, instance_id, title, x, y, w, h, created_at) VALUES (?, ?, ?, 0, ?, ?, ?, ?)")
      .run(id, instanceId, defaultWidget.title, bottom, defaultWidget.w, defaultWidget.h, unixSeconds(ctx.clock));
    const addDataPoint = ctx.db.prepare("INSERT INTO widget_data_points (widget_id, position, data_point, display) VALUES (?, ?, ?, ?)");
    defaultWidget.dataPoints.forEach((d, i) => addDataPoint.run(id, i, d.key, d.display));
    const addAction = ctx.db.prepare("INSERT INTO widget_actions (widget_id, position, action) VALUES (?, ?, ?)");
    defaultWidget.actions.forEach((key, i) => addAction.run(id, i, key));
    ctx.db.exec("COMMIT");
  } catch (error) {
    ctx.db.exec("ROLLBACK");
    throw error;
  }
}

/** Every Widget on the Board, in reading order (y, then x). */
export function listWidgets(ctx: AppContext): StoredWidget[] {
  const widgets = ctx.db.prepare("SELECT id, instance_id, title, x, y, w, h FROM widgets ORDER BY y, x, created_at, id").all() as {
    id: string;
    instance_id: string;
    title: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }[];
  const dataPoints = ctx.db.prepare("SELECT position, data_point, display FROM widget_data_points WHERE widget_id = ? ORDER BY position");
  const actions = ctx.db.prepare("SELECT position, action FROM widget_actions WHERE widget_id = ? ORDER BY position");
  return widgets.map((w) => ({
    id: w.id,
    instanceId: w.instance_id,
    title: w.title,
    placement: { x: w.x, y: w.y, w: w.w, h: w.h },
    dataPoints: (dataPoints.all(w.id) as { position: number; data_point: string; display: Display }[]).map((d) => ({
      key: d.data_point,
      position: d.position,
      display: d.display,
    })),
    actions: (actions.all(w.id) as { position: number; action: string }[]).map((a) => ({ key: a.action, position: a.position })),
  }));
}

/** The Instance a Widget shows, or undefined when there is no such Widget. */
export function widgetInstance(ctx: AppContext, widgetId: string): string | undefined {
  const row = ctx.db.prepare("SELECT instance_id FROM widgets WHERE id = ?").get(widgetId) as { instance_id: string } | undefined;
  return row?.instance_id;
}

/** The key stored at a Widget entry, or undefined when there is no such entry. */
export function entryKey(ctx: AppContext, widgetId: string, entry: "data_point" | "action", position: number): string | undefined {
  const row =
    entry === "data_point"
      ? (ctx.db.prepare("SELECT data_point AS key FROM widget_data_points WHERE widget_id = ? AND position = ?").get(widgetId, position) as
          | { key: string }
          | undefined)
      : (ctx.db.prepare("SELECT action AS key FROM widget_actions WHERE widget_id = ? AND position = ?").get(widgetId, position) as
          | { key: string }
          | undefined);
  return row?.key;
}

/** Deletes one Widget entry (spec: removing a placeholder deletes that one entry). */
export function removeEntry(ctx: AppContext, widgetId: string, entry: "data_point" | "action", position: number): void {
  const table = entry === "data_point" ? "widget_data_points" : "widget_actions";
  ctx.db.prepare(`DELETE FROM ${table} WHERE widget_id = ? AND position = ?`).run(widgetId, position);
}
