import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api, attempt } from "../lib/api";
import { Board, ShellBar } from "../board/Board";
import { LogOutEverywhere } from "../board/LogOutEverywhere";
import { copy } from "../lib/copy";
import { PageFoot } from "../components/page-foot";

/** The Board. In slice 1 ticket 01 it has no Instances yet, so it shows its empty state. */
export function BoardPage() {
  const navigate = useNavigate();
  const { username } = useRouteContext({ from: "/" });
  const [asOf] = useState(() => Date.now());

  useEffect(() => {
    document.title = `${copy.board.title} · ${copy.brand}`;
  }, []);

  async function logout() {
    await attempt(() => api.logout.$post());
    void navigate({ to: "/login", replace: true });
  }

  async function endOtherSessions() {
    const res = await attempt(() => api.sessions.others.$delete());
    if (res === "unreachable" || !res.ok) return "failed" as const;
    const { ended } = (await res.json()) as unknown as { ended: unknown };
    return typeof ended === "number" ? ended : ("failed" as const);
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <ShellBar username={username} onLogout={logout} />
      <Board statuses={[]} asOf={asOf} widgets={[]} />
      <PageFoot>
        <LogOutEverywhere endOthers={endOtherSessions} />
      </PageFoot>
    </div>
  );
}
