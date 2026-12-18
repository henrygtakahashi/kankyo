import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, schemaVersion } from "../../shared/database.js";
import { loadMigrations } from "../../shared/migrations.js";

/** The schema version before Host's connection test results. */
const PREVIOUS_VERSION = 5;

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "kankyo-credentials-migration-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** A database at version 5 holding one Pi-hole Instance and its sealed Credential. */
function databaseAtPreviousVersion(path: string): void {
  const db = new DatabaseSync(path);
  for (const migration of loadMigrations().filter((m) => m.version <= PREVIOUS_VERSION)) db.exec(migration.sql);
  db.exec(`PRAGMA user_version = ${PREVIOUS_VERSION}`);
  db.exec("INSERT INTO instances (id, app, name, url, created_at, updated_at) VALUES ('i1', 'pihole', 'Pi-hole', 'http://pi.hole', 10, 10)");
  db.exec(
    "INSERT INTO credentials (instance_id, kind, ciphertext, nonce, created_at, last_test_at, last_test_result) VALUES ('i1', 'password', x'0102', x'0304', 10, 20, 'unreachable')",
  );
  db.close();
}

const credentials = (db: DatabaseSync) => db.prepare("SELECT * FROM credentials").all();

describe("migration to Host's connection test results", () => {
  it("keeps every stored Credential as it was", () => {
    const path = join(dir, "kankyo.db");
    databaseAtPreviousVersion(path);

    const db = openDatabase(path);
    expect(schemaVersion(db)).toBeGreaterThan(PREVIOUS_VERSION);
    expect(credentials(db)).toEqual([
      {
        instance_id: "i1",
        kind: "password",
        ciphertext: new Uint8Array([1, 2]),
        nonce: new Uint8Array([3, 4]),
        key_version: 1,
        created_at: 10,
        last_test_at: 20,
        last_test_result: "unreachable",
      },
    ]);
    db.close();
  });

  it("accepts unexpected_response and no_authentication, and still refuses an unknown result", () => {
    const path = join(dir, "kankyo.db");
    databaseAtPreviousVersion(path);
    const db = openDatabase(path);
    const record = (result: string) => db.prepare("UPDATE credentials SET last_test_result = ? WHERE instance_id = 'i1'").run(result);

    record("unexpected_response");
    record("no_authentication");
    expect(() => record("maybe")).toThrow(/CHECK/);
    // Deleting the Instance still deletes its Credential.
    db.exec("DELETE FROM instances WHERE id = 'i1'");
    expect(credentials(db)).toEqual([]);
    db.close();
  });
});
