import { createMiddleware } from "hono/factory";
import type { AppContext } from "../context.js";
import { apiError } from "./api-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF: a state-changing request must carry the configured origin in its Origin header, which
 * browsers set and pages can't forge. A missing one is refused too. CORS stays closed: no
 * response ever grants another origin access.
 */
export const sameOriginOnly = (ctx: AppContext) =>
  createMiddleware(async (c, next) => {
    if (!SAFE_METHODS.has(c.req.method) && c.req.header("origin") !== ctx.origin) {
      ctx.logger.warn("request refused: not from the configured origin", { method: c.req.method, path: c.req.path });
      return c.json(apiError("cross_origin"), 403);
    }
    await next();
  });
