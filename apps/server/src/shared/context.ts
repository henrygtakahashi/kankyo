import type { Context } from "hono";
import type { Clock } from "../clock.js";
import type { Database } from "../database.js";
import type { Logger } from "../logger.js";
import type { LoginLimiter } from "../rate-limit.js";

/**
 * What every route handler is given. Its own module, so route modules don't import the app that
 * imports them (which was a type-only import cycle).
 */
export interface AppContext {
  db: Database;
  clock: Clock;
  logger: Logger;
  /** The first-run setup code, held in memory only; null once used or when a user exists. */
  setup: { code: string | null };
  /** The address a request comes from, trusting forwarded headers only from the proxy. */
  clientAddress: (c: Context) => string;
  loginLimiter: LoginLimiter;
  /** The one origin browsers use; state-changing requests from anywhere else are refused. */
  origin: string;
}
