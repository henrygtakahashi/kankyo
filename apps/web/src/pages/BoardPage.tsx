import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api, attempt } from "../api";
import { Board, ShellBar } from "../board/Board";
import { copy } from "../copy";
import { PageFoot } from "../ui";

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

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <ShellBar username={username} onLogout={logout} />
      <Board statuses={[]} asOf={asOf} widgets={[]} />
      <PageFoot />
    </div>
  );
}
