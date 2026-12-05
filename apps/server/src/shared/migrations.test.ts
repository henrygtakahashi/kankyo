import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, schemaVersion } from "./database.js";

const serverRoot = fileURLToPath(new URL("../../", import.meta.url));
const sourceMigrations = join(serverRoot, "src/shared/migrations");
const builtMigrations = join(serverRoot, "dist/shared/migrations");
const versionOneDump = fileURLToPath(new URL("./testing/fixtures/schema-version-1.sql", import.meta.url));

/** Everything a database holds that a migration could change: schema, version and rows. */
function snapshot(path: string) {
  const db = new DatabaseSync(path);
  try {
    return {
      version: schemaVersion(db),
      schema: db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY name").all(),
      users: db.prepare("SELECT * FROM users").all(),
      settings: db.prepare("SELECT * FROM settings").all(),
    };
  } finally {
    db.close();
  }
}

describe("migrations", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "kankyo-migrations-"));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("re-run nothing on a database created before they moved to files, already at version 1", async () => {
    const path = join(dir, "kankyo.db");
    const before = new DatabaseSync(path);
    before.exec(await readFile(versionOneDump, "utf8"));
    before.close();
    const expected = snapshot(path);
    expect(expected.version).toBe(1);

    openDatabase(path).close();

    // 0001 didn't run again: its tables and rows are as they were. Later migrations add to them.
    const after = snapshot(path);
    expect(after.schema).toEqual(expect.arrayContaining(expected.schema));
    expect(after.users).toEqual(expected.users);
    expect(after.settings).toEqual(expected.settings);
    expect(after.version).toBe((await readdir(sourceMigrations)).filter((name) => name.endsWith(".sql")).length);
  });

  it("ship in the built server, which applies them to a new database", async () => {
    execFileSync("npm", ["run", "build", "-w", "@kankyo/server"], { cwd: join(serverRoot, "../.."), stdio: "pipe" });

    const files = (await readdir(sourceMigrations)).filter((name) => name.endsWith(".sql")).sort();
    expect(files[0]).toBe("0001-initial-schema.sql");
    for (const name of files) {
      expect(await readFile(join(builtMigrations, name), "utf8"), name).toBe(
        await readFile(join(sourceMigrations, name), "utf8"),
      );
    }

    const built = (await import(join(serverRoot, "dist/shared/database.js"))) as typeof import("./database.js");
    const db = built.openDatabase(join(dir, "fresh.db"));
    expect(built.schemaVersion(db)).toBe(files.length);
    db.close();
    // The SQL moved unchanged: a new database gets the schema databases already in use have.
    const fromDump = join(dir, "from-dump.db");
    const dumped = new DatabaseSync(fromDump);
    dumped.exec(await readFile(versionOneDump, "utf8"));
    dumped.close();
    expect(snapshot(join(dir, "fresh.db")).schema).toEqual(expect.arrayContaining(snapshot(fromDump).schema));
  }, 120_000);
});
