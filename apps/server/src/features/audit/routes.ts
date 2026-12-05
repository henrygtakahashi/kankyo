import type { ActivityResponse } from "@kankyo/core";
import { Hono } from "hono";
import type { AppContext } from "../../shared/context.js";
import { recentAudit } from "./store.js";

/** GET /api/activity: the recent Audit entries, read-only. Entries hold only plain-text copies and fixed words. */
export function activityRoutes(ctx: AppContext) {
  return new Hono().get("/", (c) => {
    const body: ActivityResponse = { entries: recentAudit(ctx) };
    return c.json(body);
  });
}
