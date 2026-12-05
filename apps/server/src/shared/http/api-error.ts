import { zValidator } from "@hono/zod-validator";
import type { AccessError, ActionRequestError, InstanceError } from "@kankyo/core";
import type { ZodType } from "zod";

export const apiError = <C extends AccessError | InstanceError | ActionRequestError>(code: C) => ({ error: code });

/** Validates a query string; a failure is a bare 400 that never echoes what was sent. */
export const validQuery = <S extends ZodType>(schema: S) =>
  zValidator("query", schema, (result, c) => {
    if (!result.success) return c.json(apiError("invalid_request"), 400);
  });

/** Validates a JSON body; a failure is a bare 400 that never echoes what was sent. */
export const validJson = <S extends ZodType>(schema: S) =>
  zValidator("json", schema, (result, c) => {
    if (!result.success) return c.json(apiError("invalid_request"), 400);
  });
