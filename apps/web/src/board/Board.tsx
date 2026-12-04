import type { ReactNode } from "react";
import { copy } from "../copy";
import { Lockup } from "../ui";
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
    <header className="shell-bar">
      <Lockup />
      <nav className="shell-nav" aria-label="Main">
        <a href="/" aria-current="page">
          {copy.board.navBoard}
        </a>
      </nav>
      <div className="shell-user">
        <span className="who">{copy.board.signedInAs(username)}</span>
        <button type="button" className="button button-quiet" onClick={onLogout}>
          {copy.board.logout}
        </button>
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
    <main className="board">
      <div className="board-head">
        <h1>{copy.board.title}</h1>
        <p className="mono">
          {summary} · {copy.board.asOf} <time dateTime={new Date(asOf).toISOString()}>{formatClock(asOf)}</time>
        </p>
      </div>
      <div className="board-grid">
        {ordered.length === 0 ? (
          <div className="board-empty">
            <h2>{copy.board.emptyTitle}</h2>
            <p>{copy.board.emptyBody}</p>
          </div>
        ) : (
          ordered.map(({ key, placement, node }) => (
            <div
              key={key}
              className="board-cell"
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
