import { zValidator } from "@hono/zod-validator";
import { loginRequestSchema, setupCodeSchema, setupRequestSchema, type AccessError } from "@kankyo/core";
import { Hono } from "hono";
import type { ZodType } from "zod";
import type { AppContext } from "./shared/context.js";
import { unixSeconds } from "./clock.js";
import { ulid } from "./ids.js";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./passwords.js";
import { createSession, setSessionCookie } from "./sessions.js";
import { setupCodeMatches } from "./setup-code.js";

export const apiError = (code: AccessError) => ({ error: code });

/** Validates a JSON body; a failure is a bare 400 that never echoes what was sent. */
export const validJson = <S extends ZodType>(schema: S) =>
  zValidator("json", schema, (result, c) => {
    if (!result.success) return c.json(apiError("invalid_request"), 400);
  });

export function hasUser(ctx: AppContext): boolean {
  return ctx.db.prepare("SELECT 1 FROM users LIMIT 1").get() !== undefined;
}

/** First run (ADR-0005). Every route refuses once a user exists. */
export function setupRoutes(ctx: AppContext) {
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

/** Login and logout. Logout is a separate route because it needs a session. */
export function loginRoutes(ctx: AppContext) {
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
