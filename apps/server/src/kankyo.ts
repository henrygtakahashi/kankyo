import { hasUser } from "./access.js";
import { buildApp } from "./app.js";
import type { AppContext } from "./shared/context.js";
import { clientAddressResolver } from "./client-address.js";
import type { Clock } from "./shared/clock.js";
import { openDatabase, schemaVersion } from "./shared/database.js";
import type { Logger } from "./shared/logger.js";
import { loadOrCreateMasterKey } from "./shared/master-key.js";
import { LoginLimiter } from "./rate-limit.js";
import { generateSetupCode } from "./setup-code.js";

export interface KankyoDeps {
  /** SQLite file, normally /data/kankyo.db */
  databasePath: string;
  /** Folder holding the master key, normally /keys (excluded from backups) */
  keysPath: string;
  /** The built web app (apps/web/dist) */
  webRoot: string;
  clock: Clock;
  logger: Logger;
  /** The origin browsers use, such as https://kankyo.home.arpa; state-changing requests must come from it. */
  origin: string;
  /** Addresses or CIDR ranges of the reverse proxy (Caddy) whose X-Forwarded-For is trusted. */
  trustedProxies: readonly string[];
}

/** Builds a complete Kankyō server from its dependencies, without listening on a port. */
export function createKankyo(deps: KankyoDeps) {
  const { clock, logger } = deps;
  const db = openDatabase(deps.databasePath);
  loadOrCreateMasterKey(deps.keysPath);

  const ctx: AppContext = {
    db,
    clock,
    logger,
    setup: { code: null },
    clientAddress: clientAddressResolver(deps.trustedProxies),
    loginLimiter: new LoginLimiter(clock),
    origin: deps.origin,
  };
  const firstRun = !hasUser(ctx);
  logger.info("boot: database ready", { schemaVersion: schemaVersion(db), firstRun });
  if (firstRun) {
    ctx.setup.code = generateSetupCode();
    logger.setupCode(ctx.setup.code);
  }

  const app = buildApp(ctx, deps.webRoot);
  return {
    app,
    close: () => {
      db.close();
    },
  };
}
