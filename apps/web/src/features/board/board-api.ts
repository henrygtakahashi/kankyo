import type { ActionError, BoardResponse } from "@kankyo/core";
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

/** How an Action request ended, as the Board needs to say it. */
export type ActionAnswer = { result: "ok" } | { result: "error"; error: ActionError } | { result: "denied" } | { result: "unanswered" };

/** Runs an Action; Kankyō re-polls the Instance before answering. */
export async function runAction(instanceId: string, action: string, params: Record<string, unknown>): Promise<ActionAnswer> {
  const res = await attempt(() => api.actions.$post({ json: { instanceId, action, params } }));
  if (res === "unreachable") return { result: "unanswered" };
  if (res.status === 403) return { result: "denied" };
  if (res.status !== 200) return { result: "unanswered" };
  return (await res.json()) as ActionAnswer;
}
