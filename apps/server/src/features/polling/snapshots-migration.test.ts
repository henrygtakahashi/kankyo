import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, schemaVersion } from "../../shared/database.js";
import { loadMigrations } from "../../shared/migrations.js";

/** The schema version before Snapshot times moved to milliseconds. */
const PREVIOUS_VERSION = 4;
/** 2026-12-04 12:00:00 UTC, in Unix seconds, as version 4 stored it. */
const TAKEN_AT_SECONDS = 1_796_385_600;

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "kankyo-snapshots-migration-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** A database at version 4 holding one Instance and its Snapshot, as a Kankyō of that version left it. */
function databaseAtPreviousVersion(path: string): void {
  const db = new DatabaseSync(path);
  for (const migration of loadMigrations().filter((m) => m.version <= PREVIOUS_VERSION)) db.exec(migration.sql);
  db.exec(`PRAGMA user_version = ${PREVIOUS_VERSION}`);
  db.prepare("INSERT INTO instances (id, app, name, url, created_at, updated_at) VALUES ('i1', 'pihole', 'Pi-hole', 'http://pi.hole', ?, ?)").run(
    TAKEN_AT_SECONDS - 60,
    TAKEN_AT_SECONDS - 60,
  );
  db.prepare(`INSERT INTO snapshots (instance_id, data_json, taken_at) VALUES ('i1', '{"queries_today":{"value":42}}', ?)`).run(TAKEN_AT_SECONDS);
  db.close();
}

const snapshots = (db: DatabaseSync) => db.prepare("SELECT instance_id, data_json, taken_at FROM snapshots").all();

describe("migration to Snapshot times in milliseconds", () => {
  it("converts a stored Snapshot's time from Unix seconds to Unix milliseconds, keeping its data", () => {
    const path = join(dir, "kankyo.db");
    databaseAtPreviousVersion(path);

    const db = openDatabase(path);
    expect(schemaVersion(db)).toBeGreaterThan(PREVIOUS_VERSION);
    expect(snapshots(db)).toEqual([{ instance_id: "i1", data_json: '{"queries_today":{"value":42}}', taken_at: TAKEN_AT_SECONDS * 1000 }]);
    db.close();

    // Opening it again converts nothing twice.
    const reopened = openDatabase(path);
    expect(snapshots(reopened)).toEqual([expect.objectContaining({ taken_at: TAKEN_AT_SECONDS * 1000 })]);
    reopened.close();
  });

  it("leaves other times in seconds", () => {
    const path = join(dir, "kankyo.db");
    databaseAtPreviousVersion(path);

    const db = openDatabase(path);
    expect(db.prepare("SELECT created_at, updated_at FROM instances").get()).toEqual({ created_at: TAKEN_AT_SECONDS - 60, updated_at: TAKEN_AT_SECONDS - 60 });
    db.close();
  });
});
