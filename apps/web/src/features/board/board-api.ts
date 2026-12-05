import type { BoardResponse } from "@kankyo/core";
import { api, attempt } from "../../lib/api";

/** The Board as the server sees it now, or "failed" when Kankyō didn't answer. */
export async function loadBoard(): Promise<BoardResponse | "failed"> {
  const res = await attempt(() => api.board.$get());
  return res !== "unreachable" && res.ok ? ((await res.json()) as BoardResponse) : "failed";
}
