import { integrationFor, type AppKey, type IntegrationDeclaration } from "@kankyo/core";
import {
  clientAddressResolver,
  generateSetupCode,
  hasUser,
  LoginLimiter,
  type AuthContext,
} from "../features/auth/index.js";
import type { ActionsContext } from "../features/actions/index.js";
import { scheduleAuditCleanup } from "../features/audit/index.js";
import { createDefaultWidget, type BoardContext } from "../features/board/index.js";
import { findInstance } from "../features/instances/index.js";
import { Poller } from "../features/polling/index.js";
import { buildApp } from "./app.js";
import type { Clock } from "./clock.js";
import { openDatabase, schemaVersion } from "./database.js";
import type { Logger } from "./logger.js";
import { loadOrCreateMasterKey } from "./master-key.js";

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
  /** How long a call to an Instance may take before it counts as unreachable. Default 5 s. */
  outboundTimeoutMs?: number;
  /** The Capability declarations; tests pass an older Kankyō's. Default: the ones in @kankyo/core. */
  integrationFor?: (app: AppKey) => IntegrationDeclaration;
}

/** Builds a complete Kankyō server from its dependencies, without listening on a port. */
export function createKankyo(deps: KankyoDeps) {
  const { clock, logger } = deps;
  const db = openDatabase(deps.databasePath);
  const masterKey = loadOrCreateMasterKey(deps.keysPath);

  // The events and statusOf run only after the poller below exists.
  const ctx: AuthContext & BoardContext & ActionsContext = {
    db,
    clock,
    logger,
    setup: { code: null },
    clientAddress: clientAddressResolver(deps.trustedProxies),
    loginLimiter: new LoginLimiter(clock),
    origin: deps.origin,
    masterKey,
    outboundTimeoutMs: deps.outboundTimeoutMs ?? 5000,
    integrationFor: deps.integrationFor ?? integrationFor,
    instanceEvents: {
      saved: (instanceId) => {
        const instance = findInstance(ctx, instanceId);
        if (instance) createDefaultWidget(ctx, instanceId, instance.app);
        void poller.pollNow(instanceId);
      },
      changed: (instanceId) => void poller.pollNow(instanceId),
      deleted: (instanceId) => poller.forget(instanceId),
    },
    statusOf: (instanceId) => poller.statusOf(instanceId),
    runAction: (instance, action, params) => poller.act(instance, action, params),
  };
  const poller = new Poller(ctx);
  const firstRun = !hasUser(ctx);
  logger.info("boot: database ready", { schemaVersion: schemaVersion(db), firstRun });
  if (firstRun) {
    ctx.setup.code = generateSetupCode();
    logger.setupCode(ctx.setup.code);
  }

  const app = buildApp(ctx, deps.webRoot);
  poller.start();
  const stopAuditCleanup = scheduleAuditCleanup(ctx);
  let closing: Promise<void> | undefined;
  return {
    app,
    /** Resolves once no poll is running. */
    idle: () => poller.idle(),
    /** Stops polling at once, logs out of every Instance, then closes the database. Safe to call twice. */
    close: (): Promise<void> =>
      (closing ??= (stopAuditCleanup(), poller.stop()).then(() => {
        db.close();
      })),
  };
}
