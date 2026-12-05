import type { Context } from "hono";
import type { Clock } from "./clock.js";
import type { Database } from "./database.js";
import type { Logger } from "./logger.js";

/**
 * What every route handler is given. Its own module, so route modules don't import the app that
 * imports them (which was a type-only import cycle). A feature that needs more extends it, as
 * features/auth's AuthContext does.
 */
export interface AppContext {
  db: Database;
  clock: Clock;
  logger: Logger;
  /** The address a request comes from, trusting forwarded headers only from the proxy. */
  clientAddress: (c: Context) => string;
  /** The one origin browsers use; state-changing requests from anywhere else are refused. */
  origin: string;
}
