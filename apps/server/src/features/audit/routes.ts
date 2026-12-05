import { ACTIVITY_PAGE_SIZE, activityQuerySchema, type ActivityResponse } from "@kankyo/core";
import { Hono } from "hono";
import type { AppContext } from "../../shared/context.js";
import { validQuery } from "../../shared/http/api-error.js";
import { auditPage } from "./store.js";

/**
 * GET /api/activity: the Audit entries, newest first, ACTIVITY_PAGE_SIZE at a time; `?before=<id>`
 * gets the next older page. Read-only. Entries hold only plain-text copies and fixed words.
 */
export function activityRoutes(ctx: AppContext) {
  return new Hono().get("/", validQuery(activityQuerySchema), (c) => {
    const { before } = c.req.valid("query");
    const body: ActivityResponse = auditPage(ctx, ACTIVITY_PAGE_SIZE, before === undefined ? undefined : Number(before));
    return c.json(body);
  });
}
