import { z } from "zod";
import type { AppKey } from "./instances.js";

/**
 * Actions and Audit entries (ADR-0008). An Action request names the Instance, the Action key and
 * its parameters, which the server validates against the Action's declared schema.
 */
export const actionRequestSchema = z.object({
  instanceId: z.string().min(1).max(64),
  action: z.string().min(1).max(64),
  params: z.record(z.string(), z.unknown()).default({}),
});
export type ActionRequest = z.input<typeof actionRequestSchema>;

/** How an attempt ended: it ran, it failed, or Kankyō refused it (Actions switched off). */
export type AuditResult = "ok" | "error" | "denied";

/** Why an Action that ran didn't work, in words safe to store and show (no secret, no domain). */
export type ActionError = "unreachable" | "credential_rejected" | "certificate_changed" | "unexpected_answer";

/** Why an Action request was refused before anything was sent to the Instance. */
export type ActionRequestError = "actions_disabled";

export type ActionResponse = { result: "ok" } | { result: "error"; error: ActionError };

/**
 * One Audit entry: plain-text copies taken at that moment, so renaming or deleting the Instance
 * never changes it. Account events (such as "log out everywhere") have no App or Instance.
 */
export interface AuditEntry {
  id: number;
  /** Unix seconds. */
  at: number;
  username: string;
  /** "web" in slice 1. */
  device: string;
  app: AppKey | null;
  instanceName: string | null;
  /** An Action key such as "pause_blocking", or an account event such as "log_out_everywhere". */
  action: string;
  params: Record<string, unknown> | null;
  result: AuditResult;
  errorMessage: string | null;
}

/** How many entries the activity page gets at a time. */
export const ACTIVITY_PAGE_SIZE = 100;

/** One page of the activity list, newest first; `more` when older entries remain. */
export interface ActivityResponse {
  entries: AuditEntry[];
  more: boolean;
}

/** GET /api/activity?before=<id>: the page of entries older than that one. */
export const activityQuerySchema = z.object({ before: z.string().regex(/^[1-9][0-9]{0,15}$/).optional() });
