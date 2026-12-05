import type { AppType } from "@kankyo/server";
import { hc } from "hono/client";
import type { ErrorKey } from "./copy";

/** The typed client for /api: routes and bodies come from the server's own types (Hono RPC). */
export const api = hc<AppType>(window.location.origin, {
  init: { credentials: "same-origin" },
}).api;

/** Turns any failed call into a key of copy.errors. */
export async function errorOf(res: Response): Promise<ErrorKey> {
  if (res.status >= 500) return "unexpected";
  try {
    const body: unknown = await res.json();
    const code = (body as { error?: unknown }).error;
    if (
      code === "invalid_setup_code" ||
      code === "setup_closed" ||
      code === "invalid_credentials" ||
      code === "rate_limited" ||
      code === "invalid_request"
    ) {
      return code;
    }
  } catch {
    // Not JSON: fall through.
  }
  return "unexpected";
}

/** The login rate limit's wait in whole minutes, rounded up; the full 15-minute window if unknown. */
export function retryAfterMinutes(res: Response): number {
  const seconds = Number(res.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds / 60) : 15;
}

/** Runs a call; a network failure becomes "unreachable" instead of an exception. */
export async function attempt(call: () => Promise<Response>): Promise<Response | "unreachable"> {
  try {
    return await call();
  } catch {
    return "unreachable";
  }
}
