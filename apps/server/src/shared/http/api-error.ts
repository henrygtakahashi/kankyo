import { zValidator } from "@hono/zod-validator";
import type { AccessError } from "@kankyo/core";
import type { ZodType } from "zod";

export const apiError = (code: AccessError) => ({ error: code });

/** Validates a JSON body; a failure is a bare 400 that never echoes what was sent. */
export const validJson = <S extends ZodType>(schema: S) =>
  zValidator("json", schema, (result, c) => {
    if (!result.success) return c.json(apiError("invalid_request"), 400);
  });
