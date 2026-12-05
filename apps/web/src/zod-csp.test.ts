import { loginRequestSchema } from "@kankyo/core";
import { config } from "zod";
import { describe, expect, it } from "vitest";

describe("zod under the strict CSP", () => {
  it("never probes for eval: @kankyo/core turns on jitless before any schema is used", () => {
    // Zod 4 otherwise tries Function("") once, which a CSP without 'unsafe-eval' reports as a violation.
    expect(loginRequestSchema.safeParse({ username: "owner", password: "x" }).success).toBeTypeOf("boolean");
    expect(config().jitless).toBe(true);
  });
});
