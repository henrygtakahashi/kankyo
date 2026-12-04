import { Hono } from "hono";
import { hasUser, setupRoutes } from "./access.js";
import type { Clock } from "./clock.js";
import type { Database } from "./database.js";
import type { Logger } from "./logger.js";

export interface AppContext {
  db: Database;
  clock: Clock;
  logger: Logger;
  /** The first-run setup code, held in memory only; null once used or when a user exists. */
  setup: { code: string | null };
}

export function buildApp(ctx: AppContext) {
  const api = new Hono()
    .get("/access", (c) => c.json({ setupRequired: !hasUser(ctx) }))
    .route("/setup", setupRoutes(ctx));

  return new Hono().route("/api", api);
}

export type AppType = ReturnType<typeof buildApp>;
