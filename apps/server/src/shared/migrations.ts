import { readdirSync, readFileSync } from "node:fs";

/**
 * Versioned migrations: the NNNN-kebab-title.sql files in ./migrations, whose number is the schema
 * version they bring a database to (PRAGMA user_version). The build copies them next to the
 * compiled code (scripts/copy-migrations.mjs). Never edit one that has shipped: add a new file.
 */
export interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATION_FILE = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.sql$/;

export function loadMigrations(dir: URL = new URL("./migrations/", import.meta.url)): Migration[] {
  const migrations = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => {
      const match = MIGRATION_FILE.exec(name);
      if (!match) throw new Error(`migration file name is not NNNN-kebab-title.sql: ${name}`);
      return { version: Number(match[1]), name, sql: readFileSync(new URL(name, dir), "utf8") };
    });
  // Versions run 1, 2, 3… with no gap or repeat, as the array they replace did.
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) throw new Error(`migration out of sequence: ${migration.name}`);
  });
  return migrations;
}
