// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { errorOf, retryAfterMinutes } from "./api";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

describe("a rate-limited login", () => {
  it("is reported as rate_limited", async () => {
    expect(await errorOf(json(429, { error: "rate_limited" }, { "retry-after": "600" }))).toBe("rate_limited");
  });

  it("says how many whole minutes to wait, rounding up", () => {
    expect(retryAfterMinutes(json(429, {}, { "retry-after": "600" }))).toBe(10);
    expect(retryAfterMinutes(json(429, {}, { "retry-after": "61" }))).toBe(2);
    expect(retryAfterMinutes(json(429, {}, { "retry-after": "5" }))).toBe(1);
  });

  it("falls back to the full window when the header is missing or odd", () => {
    expect(retryAfterMinutes(json(429, {}))).toBe(15);
    expect(retryAfterMinutes(json(429, {}, { "retry-after": "soon" }))).toBe(15);
  });
});
