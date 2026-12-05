import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Database } from "../../shared/database.js";
import { cleanUpAudit } from "./index.js";

/**
 * The database-level seam (spec): the retention rule lives in SQLite triggers that use SQLite's
 * own clock, which the server's fake clock can't reach, so this runs against a migrated database.
 */
let dir: string;
let db: Database;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "kankyo-audit-"));
  db = openDatabase(join(dir, "kankyo.db"));
});
afterEach(async () => {
  db.close();
  await rm(dir, { recursive: true, force: true });
});

const DAY = 86_400;

/** Writes an entry dated `daysAgo` days before SQLite's now, as the server would have. */
function entry(daysAgo: number): number {
  const result = db
    .prepare(
      `INSERT INTO audit_log (at, username, device, app, instance_name, action, params_json, result)
       VALUES (unixepoch() - ?, 'owner', 'web', 'pihole', 'Pi-hole', 'pause_blocking', '{"duration_minutes":5}', 'ok')`,
    )
    .run(daysAgo * DAY);
  return Number(result.lastInsertRowid);
}

const ids = () => (db.prepare("SELECT id FROM audit_log ORDER BY id").all() as { id: number }[]).map((r) => r.id);

describe("an Audit entry", () => {
  it("can't be deleted while it is fresh, by the cleanup job or by anything else", () => {
    const fresh = entry(0);
    expect(() => db.prepare("DELETE FROM audit_log WHERE id = ?").run(fresh)).toThrow(/only be deleted after 90 days/);
    expect(cleanUpAudit(db)).toBe(0);
    expect(ids()).toEqual([fresh]);
  });

  it("can't be changed, even when old", () => {
    const old = entry(100);
    expect(() => db.prepare("UPDATE audit_log SET result = 'error' WHERE id = ?").run(old)).toThrow(/insert-only/);
  });

  it("is deleted by the cleanup job once it is more than 90 days old, and only then", () => {
    const old = entry(91);
    const recent = entry(89);
    expect(cleanUpAudit(db)).toBe(1);
    expect(ids()).toEqual([recent]);
    expect(ids()).not.toContain(old);
  });

  it("can be an account event, with no App or Instance", () => {
    expect(() =>
      db
        .prepare(
          `INSERT INTO audit_log (at, username, device, app, instance_name, action, params_json, result)
           VALUES (unixepoch(), 'owner', 'web', NULL, NULL, 'log_out_everywhere', '{"ended":2}', 'ok')`,
        )
        .run(),
    ).not.toThrow();
  });
});
