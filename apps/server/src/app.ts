import { Hono } from "hono";
import type { Clock } from "./clock.js";
import type { Database } from "./database.js";
import type { Logger } from "./logger.js";

export interface AppContext {
  db: Database;
  clock: Clock;
  logger: Logger;
}

export function buildApp(_ctx: AppContext) {
  return new Hono();
}

export type AppType = ReturnType<typeof buildApp>;
