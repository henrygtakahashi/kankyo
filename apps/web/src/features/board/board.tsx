import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { copy } from "../../lib/copy";
import { Lockup } from "../../components/lockup";
import { formatClock } from "./format";
import type { Status } from "./view";

export interface Placement {
  x: number;
  y: number;
  w: number;
  h: number;
}

const HEALTH_WORDS: Record<Status, string> = { ok: "ok", down: "down", auth_error: "invalid password", unknown: "checking" };

export function ShellBar({ username, onLogout }: { username: string; onLogout: () => void }) {
  return (
    <header className="sticky top-0 z-1 flex h-12 items-center gap-8 border-b border-rule bg-ground px-6 narrow:gap-4 narrow:px-4">
      <Lockup />
      <nav className="flex flex-1 gap-6 self-stretch" aria-label="Main">
        <a
          href="/"
          aria-current="page"
          className="-mb-px flex items-center border-b-2 border-transparent text-label font-medium text-muted no-underline aria-[current=page]:border-brass aria-[current=page]:text-ink"
        >
          {copy.board.navBoard}
        </a>
      </nav>
      <div className="flex items-center gap-4 text-label text-muted">
        <span className="narrow:hidden">{copy.board.signedInAs(username)}</span>
        <Button type="button" variant="quiet" onClick={onLogout}>
          {copy.board.logout}
        </Button>
      </div>
    </header>
  );
}

/**
 * The Board: Widgets placed on an invisible 12-column grid (ADR-0012). The grid is never drawn:
 * no column ruler, no guide lines (DESIGN.md). Narrow screens stack in (y, x) order.
 */
export function Board({
  statuses,
  asOf,
  widgets,
}: {
  statuses: Status[];
  asOf: number;
  widgets: { key: string; placement: Placement; node: ReactNode }[];
}) {
  const counts = new Map<Status, number>();
  for (const s of statuses) counts.set(s, (counts.get(s) ?? 0) + 1);
  const summary = [copy.board.instances(statuses.length), ...[...counts].map(([s, n]) => `${n} ${HEALTH_WORDS[s]}`)].join(" · ");
  const ordered = [...widgets].sort((a, b) => a.placement.y - b.placement.y || a.placement.x - b.placement.x);

  return (
    <main className="mx-auto w-full max-w-[90rem] px-6 pt-8 pb-12 narrow:px-4">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-title font-semibold tracking-[-0.015em]">{copy.board.title}</h1>
        <p className="mono text-muted">
          {summary} · {copy.board.asOf} <time dateTime={new Date(asOf).toISOString()}>{formatClock(asOf)}</time>
        </p>
      </div>
      <div className="grid auto-rows-[minmax(8.5rem,auto)] grid-cols-12 gap-4 narrow:auto-rows-auto narrow:grid-cols-[minmax(0,1fr)]">
        {ordered.length === 0 ? (
          <Card className="col-[1/span_6] mt-2 max-w-[34rem] bg-ground px-6 py-4 narrow:col-[1/-1]">
            <h2 className="text-heading font-semibold">{copy.board.emptyTitle}</h2>
            <p className="mt-1 text-pretty text-muted">{copy.board.emptyBody}</p>
          </Card>
        ) : (
          ordered.map(({ key, placement, node }) => (
            <div
              key={key}
              className="grid min-w-0 mid:col-span-6! mid:row-auto! mid:data-wide:col-[1/-1]! narrow:col-[1/-1]! narrow:row-auto!"
              data-wide={placement.w >= 8 || undefined}
              style={{ gridColumn: `${placement.x + 1} / span ${placement.w}`, gridRow: `${placement.y + 1} / span ${placement.h}` }}
            >
              {node}
            </div>
          ))
        )}
      </div>
    </main>
  );
}
