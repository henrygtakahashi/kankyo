import type { BoardResponse } from "@kankyo/core";
import { api, attempt } from "../../lib/api";

/** The Board as the server sees it now, or "failed" when Kankyō didn't answer. */
export async function loadBoard(): Promise<BoardResponse | "failed"> {
  const res = await attempt(() => api.board.$get());
  return res !== "unreachable" && res.ok ? ((await res.json()) as BoardResponse) : "failed";
}

/** Removes a placeholder from a Widget; false when Kankyō refused or didn't answer. */
export async function removePlaceholder(widgetId: string, entry: "data_point" | "action", position: number): Promise<boolean> {
  const param = { param: { id: widgetId, position: String(position) } };
  const res = await attempt(() =>
    entry === "data_point"
      ? api.board.widgets[":id"]["data-points"][":position"].$delete(param)
      : api.board.widgets[":id"].actions[":position"].$delete(param),
  );
  return res !== "unreachable" && res.ok;
}
