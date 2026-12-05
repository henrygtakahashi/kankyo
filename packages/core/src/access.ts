import "./zod-config.js";
import { z } from "zod";

/** Shared between the first-run screen, the login form and the server (ADR-0005, ADR-0006). */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 512;

export const setupCodeSchema = z.object({
  code: z.string().trim().min(1).max(64),
});

export const usernameSchema = z.string().trim().min(1).max(64);

export const setupRequestSchema = setupCodeSchema.extend({
  username: usernameSchema,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
});

export const loginRequestSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export type SetupRequest = z.infer<typeof setupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;

/** Error codes the API returns. The web app maps each to its own copy. */
export type AccessError =
  | "invalid_request"
  | "invalid_setup_code"
  | "setup_closed"
  | "invalid_credentials"
  | "rate_limited"
  | "cross_origin"
  | "unauthenticated";
