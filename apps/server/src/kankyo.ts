import { buildApp } from "./app.js";
import type { Clock } from "./clock.js";
import { openDatabase } from "./database.js";
import type { Logger } from "./logger.js";
import { loadOrCreateMasterKey } from "./master-key.js";
import { generateSetupCode } from "./setup-code.js";

export interface KankyoDeps {
  /** SQLite file, normally /data/kankyo.db */
  databasePath: string;
  /** Folder holding the master key, normally /keys (excluded from backups) */
  keysPath: string;
  clock: Clock;
  logger: Logger;
}

/** Builds a complete Kankyō server from its dependencies, without listening on a port. */
export async function createKankyo(deps: KankyoDeps) {
  const { clock, logger } = deps;
  const db = openDatabase(deps.databasePath);
  loadOrCreateMasterKey(deps.keysPath);

  const hasUser = db.prepare("SELECT 1 FROM users LIMIT 1").get() !== undefined;
  if (!hasUser) logger.setupCode(generateSetupCode());

  const app = buildApp({ db, clock, logger });
  return {
    app,
    close: async () => {
      db.close();
    },
  };
}
