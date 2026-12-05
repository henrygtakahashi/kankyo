import { integrationFor, type AppKey, type Display, type Placement } from "@kankyo/core";
import type { AppContext } from "../../shared/context.js";
import { unixSeconds } from "../../shared/clock.js";
import { ulid } from "../../shared/ids.js";

export interface StoredWidget {
  id: string;
  instanceId: string;
  title: string;
  placement: Placement;
  /** Capability keys as stored: plain text, checked against the declaration when read (ADR-0011). */
  dataPoints: { key: string; display: Display }[];
  actions: string[];
}

/**
 * Places an Instance's Default Widget, as its Integration declares it, under every Widget
 * already on the Board, at the left edge.
 */
export function createDefaultWidget(ctx: AppContext, instanceId: string, app: AppKey): void {
  const { defaultWidget } = integrationFor(app);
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
  const dataPoints = ctx.db.prepare("SELECT data_point, display FROM widget_data_points WHERE widget_id = ? ORDER BY position");
  const actions = ctx.db.prepare("SELECT action FROM widget_actions WHERE widget_id = ? ORDER BY position");
  return widgets.map((w) => ({
    id: w.id,
    instanceId: w.instance_id,
    title: w.title,
    placement: { x: w.x, y: w.y, w: w.w, h: w.h },
    dataPoints: (dataPoints.all(w.id) as { data_point: string; display: Display }[]).map((d) => ({ key: d.data_point, display: d.display })),
    actions: (actions.all(w.id) as { action: string }[]).map((a) => a.action),
  }));
}
