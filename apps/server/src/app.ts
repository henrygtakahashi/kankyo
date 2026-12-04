import { Hono } from "hono";
import { hasUser, loginRoutes, setupRoutes } from "./access.js";
import { clearSessionCookie, deleteSession, requireSession } from "./sessions.js";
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
    .route("/setup", setupRoutes(ctx))
    .route("/login", loginRoutes(ctx))
    .get("/me", requireSession(ctx), (c) => c.json({ username: c.var.session.username }))
    .post("/logout", requireSession(ctx), (c) => {
      deleteSession(ctx, c.var.session.id);
      clearSessionCookie(c);
      ctx.logger.info("logout: session deleted");
      return c.body(null, 204);
    });

  return new Hono().route("/api", api);
}

export type AppType = ReturnType<typeof buildApp>;
