import type { BoardResponse } from "@kankyo/core";
import { useEffect, useState } from "react";
import { api, attempt } from "../../lib/api";
import { Board } from "./board";
import { LiveBoard } from "./live-board";
import { loadBoard, removePlaceholder, runAction } from "./board-api";
import type { BoardAction, PendingAction } from "./live-board";
import { LogOutEverywhere } from "../auth";
import { copy } from "../../lib/copy";
import { PageFoot } from "../../components/page-foot";
import { ShellBar } from "../../components/shell-bar";
import { useLogOut } from "../../lib/use-log-out";

/** How often the page asks for the Board again; the server itself polls each Instance every 15 s. */
const REFRESH_MS = 5000;

/**
 * The Board, kept current: it asks the server again every 5 seconds and redraws every second,
 * so ages and a pause's time left move. Ages are measured on the server's clock, corrected by
 * the difference seen when the Board arrived.
 */
export function BoardPage({ username, initial }: { username: string; initial: BoardResponse | "failed" }) {
  const [response, setResponse] = useState(initial === "failed" ? undefined : initial);
  const [offset, setOffset] = useState(() => (initial === "failed" ? 0 : initial.now - Date.now()));
  const [now, setNow] = useState(() => Date.now() + offset);
  const logout = useLogOut();

  useEffect(() => {
    document.title = `${copy.board.title} · ${copy.brand}`;
  }, []);

  async function refresh() {
    const next = await loadBoard();
    if (next === "failed") return;
    setResponse(next);
    setOffset(next.now - Date.now());
  }

  useEffect(() => {
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const [pending, setPending] = useState<Record<string, PendingAction>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});

  /** One Action at a time per Instance; its answer comes after Kankyō has re-polled it. */
  async function run(instanceId: string, action: BoardAction, params: Record<string, unknown>) {
    if (pending[instanceId] !== undefined) return;
    const mark: PendingAction = action === "resume_blocking" ? "resume" : (params.duration_minutes as 5 | 15 | 30);
    setPending((p) => ({ ...p, [instanceId]: mark }));
    const answer = await runAction(instanceId, action, params);
    const verb = copy.board.actionVerb[action] ?? action;
    const failure =
      answer.result === "ok"
        ? undefined
        : answer.result === "error"
          ? copy.board.actionFailed(verb, copy.board.actionReason[answer.error] ?? answer.error)
          : answer.result === "denied"
            ? copy.board.actionDenied(verb)
            : copy.board.actionUnanswered(verb);
    setFailures((f) => without(f, instanceId, failure));
    await refresh();
    setPending((p) => without(p, instanceId));
  }

  async function remove(widgetId: string, entry: "data_point" | "action", position: number) {
    if (await removePlaceholder(widgetId, entry, position)) await refresh();
  }

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(tick);
  }, [offset]);

  async function endOtherSessions() {
    const res = await attempt(() => api.sessions.others.$delete());
    if (res === "unreachable" || !res.ok) return "failed" as const;
    const { ended } = (await res.json()) as unknown as { ended: unknown };
    return typeof ended === "number" ? ended : ("failed" as const);
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <ShellBar username={username} current="board" onLogout={() => void logout()} />
      {response ? <LiveBoard
          response={response}
          now={now}
          onRemove={(id, entry, position) => void remove(id, entry, position)}
          actions={{ run: (id, action, params) => void run(id, action, params), pending, failures }}
        /> : <Board statuses={[]} asOf={now} widgets={[]} />}
      <PageFoot>
        <LogOutEverywhere endOthers={endOtherSessions} />
      </PageFoot>
    </div>
  );
}

/** A copy of a per-Instance record with that Instance's entry replaced, or removed when there's no value. */
function without<V>(record: Record<string, V>, key: string, value?: V): Record<string, V> {
  const next = { ...record };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}
