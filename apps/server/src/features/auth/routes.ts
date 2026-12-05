import { loginRequestSchema, setupCodeSchema, setupRequestSchema } from "@kankyo/core";
import { Hono } from "hono";
import type { AppContext } from "../../shared/context.js";
import type { AuthContext } from "./context.js";
import { unixSeconds } from "../../shared/clock.js";
import { ulid } from "../../shared/ids.js";
import { recordAudit } from "../audit/index.js";
import { apiError, validJson } from "../../shared/http/api-error.js";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./passwords.js";
import {
  clearSessionCookie,
  createSession,
  deleteOtherSessions,
  deleteSession,
  setSessionCookie,
  type SessionEnv,
} from "./sessions.js";
import { setupCodeMatches } from "./setup-code.js";

export function hasUser(ctx: AppContext): boolean {
  return ctx.db.prepare("SELECT 1 FROM users LIMIT 1").get() !== undefined;
}

/** First run (ADR-0005). Every route refuses once a user exists. */
export function setupRoutes(ctx: AuthContext) {
  return new Hono()
    .use(async (c, next) => {
      if (ctx.setup.code === null || hasUser(ctx)) return c.json(apiError("setup_closed"), 403);
      await next();
    })
    .post("/code", validJson(setupCodeSchema), (c) => {
      const { code } = c.req.valid("json");
      if (!setupCodeMatches(ctx.setup.code!, code)) return c.json(apiError("invalid_setup_code"), 403);
      return c.body(null, 204);
    })
    .post("/", validJson(setupRequestSchema), async (c) => {
      const { code, username, password } = c.req.valid("json");
      if (!setupCodeMatches(ctx.setup.code!, code)) return c.json(apiError("invalid_setup_code"), 403);
      const passwordHash = await hashPassword(password);
      // Checked again after the slow hash: two concurrent requests with the right code create one user.
      if (ctx.setup.code === null || hasUser(ctx)) return c.json(apiError("setup_closed"), 403);
      ctx.setup.code = null;
      ctx.db
        .prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)")
        .run(ulid(ctx.clock), username, passwordHash, unixSeconds(ctx.clock));
      ctx.logger.info("first run: owner created, setup closed");
      return c.json({ username }, 201);
    });
}

/** Login. Logout is with the session routes, because it needs a session. */
export function loginRoutes(ctx: AuthContext) {
  return new Hono().post("/", validJson(loginRequestSchema), async (c) => {
    const address = ctx.clientAddress(c);
    const wait = ctx.loginLimiter.retryAfter(address);
    if (wait > 0) {
      ctx.logger.warn("login: rate limited", { retryAfterSeconds: wait });
      c.header("Retry-After", String(wait));
      return c.json(apiError("rate_limited"), 429);
    }
    const { username, password } = c.req.valid("json");
    const user = ctx.db.prepare("SELECT id, password_hash FROM users WHERE username = ?").get(username) as
      | { id: string; password_hash: string }
      | undefined;
    const ok = user ? await verifyPassword(password, user.password_hash) : (await burnPasswordCheck(password), false);
    if (!user || !ok) {
      ctx.loginLimiter.recordFailure(address);
      ctx.logger.warn("login: refused");
      return c.json(apiError("invalid_credentials"), 401);
    }
    setSessionCookie(c, createSession(ctx, user.id, c.req.header("user-agent")));
    ctx.logger.info("login: session started");
    return c.body(null, 204);
  });
}

/** Public: everything a browser needs before it has a session. */
export function publicAuthRoutes(ctx: AuthContext) {
  return new Hono()
    .get("/access", (c) => c.json({ setupRequired: !hasUser(ctx) }))
    .route("/setup", setupRoutes(ctx))
    .route("/login", loginRoutes(ctx));
}

/** Routes for a signed-in owner. Mounted after requireSession, which sets c.var.session. */
export function sessionRoutes(ctx: AppContext) {
  return new Hono<SessionEnv>()
    .get("/me", (c) => c.json({ username: c.var.session.username }))
    .post("/logout", (c) => {
      deleteSession(ctx, c.var.session.id);
      clearSessionCookie(c);
      ctx.logger.info("logout: session deleted");
      return c.body(null, 204);
    })
    .delete("/sessions/others", (c) => {
      const ended = deleteOtherSessions(ctx, c.var.session);
      // An account event: no App or Instance, and only the count, never a token. The device is
      // "web" in this slice (spec).
      recordAudit(ctx, {
        username: c.var.session.username,
        device: "web",
        app: null,
        instanceName: null,
        action: "log_out_everywhere",
        params: { ended },
        result: "ok",
        errorMessage: null,
      });
      ctx.logger.info("log out everywhere: other sessions deleted", { ended, device: "web" });
      return c.json({ ended });
    });
}
