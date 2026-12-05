import type { ActivityResponse } from "@kankyo/core";
import { api, attempt } from "../../lib/api";

/** One page of Audit entries, older than `before` when given, or "failed" when Kankyō didn't answer. */
export async function loadActivity(before?: number): Promise<ActivityResponse | "failed"> {
  const res = await attempt(() => api.activity.$get({ query: before === undefined ? {} : { before: String(before) } }));
  return res !== "unreachable" && res.ok ? ((await res.json()) as ActivityResponse) : "failed";
}
