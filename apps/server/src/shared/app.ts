import { Hono } from "hono";
import { actionRoutes, type ActionsContext } from "../features/actions/index.js";
import { activityRoutes } from "../features/audit/index.js";
import { publicAuthRoutes, requireSession, sessionRoutes, type AuthContext } from "../features/auth/index.js";
import { boardRoutes, type BoardContext } from "../features/board/index.js";
import { instanceRoutes } from "../features/instances/index.js";
import { statusRoutes } from "../features/polling/index.js";
import { pageRoutes } from "../features/web-app/index.js";
import { sameOriginOnly } from "./http/same-origin.js";
import { securityHeaders } from "./http/security-headers.js";

/** Composes the features into one app: the only shared module, with the factory, that imports them. */
export function buildApp(ctx: AuthContext & BoardContext & ActionsContext, webRoot: string) {
  const api = new Hono()
    .route("/", publicAuthRoutes(ctx))
    // Everything registered below needs a session, unknown routes included.
    .use(requireSession(ctx))
    .route("/", sessionRoutes(ctx))
    .route("/instances", instanceRoutes(ctx))
    .route("/board", boardRoutes(ctx))
    .route("/statuses", statusRoutes(ctx))
    .route("/actions", actionRoutes(ctx))
    .route("/activity", activityRoutes(ctx));

  const app = new Hono().use(securityHeaders).use(sameOriginOnly(ctx)).route("/api", api);
  app.all("/api/*", (c) => c.json({ error: "not_found" }, 404));
  app.onError((error, c) => {
    ctx.logger.error("request failed", { method: c.req.method, path: c.req.path, error });
    return c.json({ error: "internal" }, 500);
  });
  return app.route("/", pageRoutes(ctx, webRoot));
}

export type AppType = ReturnType<typeof buildApp>;
