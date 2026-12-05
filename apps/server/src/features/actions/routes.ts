import { actionRequestSchema, type ActionError, type ActionResponse } from "@kankyo/core";
import { Hono } from "hono";
import { apiError, validJson } from "../../shared/http/api-error.js";
import type { SessionEnv } from "../auth/index.js";
import { recordAudit } from "../audit/index.js";
import { findInstance } from "../instances/index.js";
import type { ActionsContext } from "./context.js";

/** What an Audit entry says about a failed Action: fixed words, never the Instance's own. */
const ERROR_WORDS: Record<ActionError, string> = {
  unreachable: "instance unreachable",
  credential_rejected: "password rejected",
  certificate_changed: "certificate changed",
  unexpected_answer: "unexpected answer from the instance",
};

/** The device every request comes from in slice 1 (spec). */
const DEVICE = "web";

/**
 * POST /api/actions: runs one Action on one Instance (ADR-0008). The parameters are checked
 * against the Action's declared schema; with Actions switched off the request is refused and
 * recorded as denied. Every attempt that names a real Instance and Action is recorded, with
 * plain-text copies of the username, device, App and Instance name. The Instance is re-polled
 * before answering, so the Board the browser asks for next shows the result.
 */
export function actionRoutes(ctx: ActionsContext) {
  return new Hono<SessionEnv>().post("/", validJson(actionRequestSchema), async (c) => {
    const { instanceId, action, params } = c.req.valid("json");
    const instance = findInstance(ctx, instanceId);
    const declared = instance && ctx.integrationFor(instance.app).actions.find((a) => a.key === action);
    if (!instance || !declared) return c.json(apiError("not_found"), 404);
    const valid = declared.parameters.safeParse(params);
    if (!valid.success) return c.json(apiError("invalid_request"), 400);
    const checked = valid.data as Record<string, unknown>;

    const audit = (result: "ok" | "error" | "denied", errorMessage: string | null = null) =>
      recordAudit(ctx, {
        username: c.var.session.username,
        device: DEVICE,
        app: instance.app,
        instanceName: instance.name,
        action,
        params: checked,
        result,
        errorMessage,
      });

    if (!instance.actionsEnabled) {
      audit("denied");
      ctx.logger.info("action: denied, actions switched off", { instanceId, action });
      return c.json(apiError("actions_disabled"), 403);
    }
    const outcome = await ctx.runAction(instance, action, checked);
    audit(outcome.result, outcome.result === "error" ? ERROR_WORDS[outcome.error] : null);
    ctx.logger.info("action: ran", { instanceId, action, result: outcome.result, ...(outcome.result === "error" ? { error: outcome.error } : {}) });
    const body: ActionResponse = outcome;
    return c.json(body, 200);
  });
}
