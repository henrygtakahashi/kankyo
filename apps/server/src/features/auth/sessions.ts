import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { apiError } from "../../shared/http/api-error.js";
import type { AppContext } from "../../shared/context.js";
import { unixSeconds } from "../../shared/clock.js";
import { ulid } from "../../shared/ids.js";

/** Web sessions (ADR-0006): a random token in an HttpOnly cookie, only its hash in SQLite. */

export const SESSION_COOKIE = "kankyo_session";
const DAY = 86400;
export const SESSION_IDLE_SECONDS = 30 * DAY;
export const SESSION_ABSOLUTE_SECONDS = 90 * DAY;

export interface Session {
  id: string;
  userId: string;
  username: string;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function createSession(ctx: AppContext, userId: string, userAgent: string | undefined): string {
  const token = randomBytes(32).toString("base64url");
  const now = unixSeconds(ctx.clock);
  ctx.db
    .prepare(
      "INSERT INTO sessions (id, user_id, token_hash, user_agent, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(ulid(ctx.clock), userId, hashToken(token), userAgent?.slice(0, 256) ?? null, now, now + SESSION_IDLE_SECONDS);
  return token;
}

/**
 * Finds a live session and counts this as use: its expiry slides to now + 30 days, capped at
 * 90 days after login (spec: session tokens). An expired session is never found again.
 */
export function useSession(ctx: AppContext, token: string): Session | undefined {
  const now = unixSeconds(ctx.clock);
  const row = ctx.db
    .prepare(
      `SELECT s.id, s.user_id AS userId, u.username
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ? AND s.created_at + ? > ?`,
    )
    .get(hashToken(token), now, SESSION_ABSOLUTE_SECONDS, now) as Session | undefined;
  if (!row) return undefined;
  ctx.db
    .prepare("UPDATE sessions SET expires_at = MIN(? + ?, created_at + ?) WHERE id = ?")
    .run(now, SESSION_IDLE_SECONDS, SESSION_ABSOLUTE_SECONDS, row.id);
  return { ...row };
}

export function deleteSession(ctx: AppContext, id: string): void {
  ctx.db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
}

/** "Log out everywhere": ends the owner's other sessions, the recovery path for a lost device. */
export function deleteOtherSessions(ctx: AppContext, current: Session): number {
  const result = ctx.db.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?").run(current.userId, current.id);
  return Number(result.changes);
}

export function setSessionCookie(c: Context, token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
    path: "/",
    // The browser keeps it for the 90-day cap; the server ends it earlier when it goes unused.
    maxAge: SESSION_ABSOLUTE_SECONDS,
  });
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE, { httpOnly: true, secure: true, sameSite: "Strict", path: "/" });
}

export function currentSession(ctx: AppContext, c: Context): Session | undefined {
  const token = getCookie(c, SESSION_COOKIE);
  return token ? useSession(ctx, token) : undefined;
}

export type SessionEnv = { Variables: { session: Session } };

/** Lets a request through only with a valid session, which it puts in c.var.session. */
export const requireSession = (ctx: AppContext) =>
  createMiddleware<SessionEnv>(async (c, next) => {
    const session = currentSession(ctx, c);
    if (!session) return c.json(apiError("unauthenticated"), 401);
    c.set("session", session);
    await next();
  });
