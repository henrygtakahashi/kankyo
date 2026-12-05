import { useRouteContext } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api, attempt } from "../../lib/api";
import { Board } from "./board";
import { LogOutEverywhere } from "../auth";
import { copy } from "../../lib/copy";
import { PageFoot } from "../../components/page-foot";
import { ShellBar } from "../../components/shell-bar";
import { useLogOut } from "../../lib/use-log-out";

/** The Board. In slice 1 ticket 01 it has no Instances yet, so it shows its empty state. */
export function BoardPage() {
  const { username } = useRouteContext({ from: "/" });
  const [asOf] = useState(() => Date.now());

  useEffect(() => {
    document.title = `${copy.board.title} · ${copy.brand}`;
  }, []);

  const logout = useLogOut();

  async function endOtherSessions() {
    const res = await attempt(() => api.sessions.others.$delete());
    if (res === "unreachable" || !res.ok) return "failed" as const;
    const { ended } = (await res.json()) as unknown as { ended: unknown };
    return typeof ended === "number" ? ended : ("failed" as const);
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <ShellBar username={username} current="board" onLogout={() => void logout()} />
      <Board statuses={[]} asOf={asOf} widgets={[]} />
      <PageFoot>
        <LogOutEverywhere endOthers={endOtherSessions} />
      </PageFoot>
    </div>
  );
}
