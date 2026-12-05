import type { AppKey, AuditEntry, AuditResult } from "@kankyo/core";
import { unixSeconds } from "../../shared/clock.js";
import type { AppContext } from "../../shared/context.js";
import type { Database } from "../../shared/database.js";

/** What an Audit entry records; `at` comes from the server's clock. */
export interface NewAuditEntry {
  username: string;
  device: string;
  app: AppKey | null;
  instanceName: string | null;
  action: string;
  params: Record<string, unknown> | null;
  result: AuditResult;
  /** Fixed words only: never a secret, a domain or an upstream message. */
  errorMessage: string | null;
}

/** Writes one Audit entry. Entries are insert-only (the table refuses updates). */
export function recordAudit(ctx: AppContext, entry: NewAuditEntry): void {
  ctx.db
    .prepare(
      `INSERT INTO audit_log (at, username, device, app, instance_name, action, params_json, result, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      unixSeconds(ctx.clock),
      entry.username,
      entry.device,
      entry.app,
      entry.instanceName,
      entry.action,
      entry.params === null ? null : JSON.stringify(entry.params),
      entry.result,
      entry.errorMessage,
    );
}

interface Row {
  id: number;
  at: number;
  username: string;
  device: string;
  app: AppKey | null;
  instance_name: string | null;
  action: string;
  params_json: string | null;
  result: AuditResult;
  error_message: string | null;
}

/** The most recent Audit entries, newest first. */
export function recentAudit(ctx: AppContext, limit = 100): AuditEntry[] {
  const rows = ctx.db.prepare("SELECT * FROM audit_log ORDER BY at DESC, id DESC LIMIT ?").all(limit) as unknown as Row[];
  return rows.map((r) => ({
    id: r.id,
    at: r.at,
    username: r.username,
    device: r.device,
    app: r.app,
    instanceName: r.instance_name,
    action: r.action,
    params: r.params_json === null ? null : (JSON.parse(r.params_json) as Record<string, unknown>),
    result: r.result,
    errorMessage: r.error_message,
  }));
}

/** The daily cleanup: deletes entries older than 90 days, by SQLite's clock. Returns how many. */
export function cleanUpAudit(db: Database): number {
  return Number(db.prepare("DELETE FROM audit_log WHERE at <= unixepoch() - 90 * 86400").run().changes);
}
