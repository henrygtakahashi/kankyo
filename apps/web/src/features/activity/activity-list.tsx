import { appName, integrationFor, type ActivityResponse, type AuditEntry, type AuditResult } from "@kankyo/core";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusGlyph, type GlyphShape } from "../../components/status-glyph";
import { copy } from "../../lib/copy";

const SHAPE: Record<AuditResult, GlyphShape> = { ok: "dot", error: "triangle", denied: "crossed-square" };
const TONE: Record<AuditResult, string> = { ok: "text-ok", error: "text-danger", denied: "text-ink" };

const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dateAndTime = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fullDate = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The time alone for today's entries, with the date for older ones (and the year for last year's). */
function when(atMs: number, nowMs: number): string {
  const at = new Date(atMs);
  const now = new Date(nowMs);
  if (at.toDateString() === now.toDateString()) return time.format(at);
  return at.getFullYear() === now.getFullYear() ? dateAndTime.format(at) : fullDate.format(at);
}

/** What happened, in words: the Action's declared label (or the account event's) and its parameter. */
function summary(entry: AuditEntry): string {
  const declared = entry.app ? integrationFor(entry.app).actions.find((a) => a.key === entry.action)?.label : undefined;
  const label = declared ?? copy.activity.events[entry.action] ?? entry.action;
  const params = entry.params ?? {};
  const detail =
    typeof params.duration_minutes === "number"
      ? copy.activity.minutes(params.duration_minutes)
      : typeof params.ended === "number"
        ? copy.activity.otherSessions(params.ended)
        : undefined;
  return detail ? `${label} · ${detail}` : label;
}

function Row({ entry, now }: { entry: AuditEntry; now: number }) {
  const id = useId();
  const ms = entry.at * 1000;
  const reason = entry.result === "denied" ? copy.activity.denied : entry.result === "error" ? entry.errorMessage : null;
  return (
    <li
      className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-baseline gap-x-6 gap-y-1 border-b border-rule py-3 narrow:grid-cols-1"
      aria-labelledby={`${id}-what ${id}-result ${id}-when`}
      data-result={entry.result}
    >
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 narrow:order-last">
        <span
          id={`${id}-result`}
          className={cn("inline-flex items-center gap-[0.45em] font-mono text-label leading-[1.4] font-medium", TONE[entry.result])}
        >
          <StatusGlyph shape={SHAPE[entry.result]} />
          {copy.activity.result[entry.result]}
        </span>
        <time id={`${id}-when`} className="mono text-muted" dateTime={new Date(ms).toISOString()}>
          {when(ms, now)}
        </time>
      </p>
      <div className="grid min-w-0 gap-0.5">
        <p id={`${id}-what`} className="text-body font-semibold text-ink">
          {summary(entry)}
        </p>
        {entry.instanceName !== null && entry.app !== null ? (
          <p className="text-label break-words text-muted">
            {entry.instanceName} · {appName(entry.app)}
          </p>
        ) : null}
        <p className="mono text-muted">
          {entry.username} · {entry.device}
        </p>
        {reason ? <p className={cn("text-label", entry.result === "error" ? "text-danger" : "text-ink")}>{reason}</p> : null}
      </div>
    </li>
  );
}

/**
 * The Audit entries, newest first, as rows over hairlines. Read-only: nothing in a row can be
 * pressed. Older entries come a page at a time with "Show more".
 */
export function ActivityList({
  initial,
  now,
  loadMore,
}: {
  initial: ActivityResponse;
  now: number;
  loadMore: (before: number) => Promise<ActivityResponse | "failed">;
}) {
  const [entries, setEntries] = useState(initial.entries);
  const [more, setMore] = useState(initial.more);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (entries.length === 0) {
    return (
      <div className="max-w-[34rem] rounded-sm border border-rule px-6 py-4">
        <h2 className="text-heading font-semibold">{copy.activity.emptyTitle}</h2>
        <p className="mt-1 text-pretty text-muted">{copy.activity.emptyBody}</p>
      </div>
    );
  }

  async function showMore() {
    const last = entries.at(-1);
    if (!last) return;
    setBusy(true);
    setFailed(false);
    const page = await loadMore(last.id);
    setBusy(false);
    if (page === "failed") return setFailed(true);
    setEntries((shown) => [...shown, ...page.entries]);
    setMore(page.more);
  }

  return (
    <div className="grid gap-4">
      <ol className="border-t border-rule" aria-label={copy.activity.listName}>
        {entries.map((entry) => (
          <Row key={entry.id} entry={entry} now={now} />
        ))}
      </ol>
      {more ? (
        <div className="grid justify-items-start gap-2">
          <Button type="button" variant="quiet" disabled={busy} aria-busy={busy || undefined} onClick={() => void showMore()}>
            {copy.activity.showMore}
          </Button>
          <p role="status" className="text-label text-danger empty:hidden">
            {failed ? copy.activity.failed : null}
          </p>
        </div>
      ) : null}
    </div>
  );
}
