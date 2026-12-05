import type { ActivityResponse } from "@kankyo/core";
import { useEffect } from "react";
import { PageFoot } from "../../components/page-foot";
import { ShellBar } from "../../components/shell-bar";
import { copy } from "../../lib/copy";
import { useLogOut } from "../../lib/use-log-out";
import { loadActivity } from "./activity-api";
import { ActivityList } from "./activity-list";

/** The read-only activity page: the Audit entries, newest first, a page at a time. */
export function ActivityPage({ username, initial }: { username: string; initial: ActivityResponse | "failed" }) {
  const logout = useLogOut();
  useEffect(() => {
    document.title = `${copy.activity.title} · ${copy.brand}`;
  }, []);
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <ShellBar username={username} current="activity" onLogout={() => void logout()} />
      <main className="mx-auto w-full max-w-[90rem] px-6 pt-8 pb-12 narrow:px-4">
        <div className="max-w-[48rem]">
          <div className="mb-6 grid gap-1">
            <h1 className="text-title font-semibold tracking-[-0.015em]">{copy.activity.title}</h1>
            <p className="text-pretty text-muted">{copy.activity.lede}</p>
          </div>
          {initial === "failed" ? (
            <p className="text-pretty text-danger">{copy.activity.loadFailed}</p>
          ) : (
            <ActivityList initial={initial} now={Date.now()} loadMore={loadActivity} />
          )}
        </div>
      </main>
      <PageFoot />
    </div>
  );
}
