import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { apiError, hasUser, loginRoutes, setupRoutes } from "./access.js";
import { pageRoutes } from "./pages.js";
import { securityHeaders } from "./security-headers.js";
import type { AppContext } from "./shared/context.js";
import { clearSessionCookie, deleteOtherSessions, deleteSession, requireSession } from "./sessions.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF: a state-changing request must carry the configured origin in its Origin header, which
 * browsers set and pages can't forge. A missing one is refused too. CORS stays closed: no
 * response ever grants another origin access.
 */
const sameOriginOnly = (ctx: AppContext) =>
  createMiddleware(async (c, next) => {
    if (!SAFE_METHODS.has(c.req.method) && c.req.header("origin") !== ctx.origin) {
      ctx.logger.warn("request refused: not from the configured origin", { method: c.req.method, path: c.req.path });
      return c.json(apiError("cross_origin"), 403);
    }
    await next();
  });

export function buildApp(ctx: AppContext, webRoot: string) {
  const api = new Hono()
    // Public: everything a browser needs before it has a session.
    .get("/access", (c) => c.json({ setupRequired: !hasUser(ctx) }))
    .route("/setup", setupRoutes(ctx))
    .route("/login", loginRoutes(ctx))
    // Everything registered below needs a session, unknown routes included.
    .use(requireSession(ctx))
    .get("/me", (c) => c.json({ username: c.var.session.username }))
    .post("/logout", (c) => {
      deleteSession(ctx, c.var.session.id);
      clearSessionCookie(c);
      ctx.logger.info("logout: session deleted");
      return c.body(null, 204);
    })
    .delete("/sessions/others", (c) => {
      const ended = deleteOtherSessions(ctx, c.var.session);
      // The device is "web" in this slice (spec); the Audit entry for this comes in ticket 10.
      ctx.logger.info("log out everywhere: other sessions deleted", { ended, device: "web" });
      return c.json({ ended });
    });

  const app = new Hono().use(securityHeaders).use(sameOriginOnly(ctx)).route("/api", api);
  app.all("/api/*", (c) => c.json({ error: "not_found" }, 404));
  app.onError((error, c) => {
    ctx.logger.error("request failed", { method: c.req.method, path: c.req.path, error });
    return c.json({ error: "internal" }, 500);
  });
  return app.route("/", pageRoutes(ctx, webRoot));
}

export type AppType = ReturnType<typeof buildApp>;
