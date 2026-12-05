import type * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatAge, formatClock, formatCount, formatPercent, formatRemaining } from "./format";
import type { Blocking, PiholeWidgetView, Status } from "./view";

const STATUS_TEXT: Record<Status, string> = {
  ok: "ok",
  down: "down",
  auth_error: "invalid password",
  unknown: "checking…",
};

const STATUS_TONE = { ok: "ok", down: "danger", auth_error: "danger", unknown: "muted" } as const;

const ACTION_BLOCKED_REASON: Record<Exclude<Status, "ok">, string> = {
  down: "Actions are unavailable while the Instance is down.",
  auth_error: "Actions are unavailable until the password is replaced.",
  unknown: "Actions wait for the first check to finish.",
};

/** Shape carries the status as much as colour does: dot, crossed square, triangle, dashed ring. */
export function StatusMark({ status }: { status: Status }) {
  return (
    <Badge tone={STATUS_TONE[status]} data-status={status}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        {status === "ok" && <circle cx="6" cy="6" r="4" fill="currentColor" />}
        {status === "down" && (
          <path d="M1.5 1.5h9v9h-9zM3.5 3.5l5 5M8.5 3.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        )}
        {status === "auth_error" && (
          <>
            <path d="M6 1.2 11 10.5H1Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M6 4.6v2.6M6 8.6v.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}
        {status === "unknown" && (
          <circle cx="6" cy="6" r="4.3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 1.7" />
        )}
      </svg>
      {STATUS_TEXT[status]}
    </Badge>
  );
}

/**
 * Blocking as a glyph and words. Tones: the glyph is green when enabled, brass when disabled and
 * persimmon with the words when paused. Stale data mutes it all: an old pause never looks live.
 */
function BlockingBadge({ blocking, stale }: { blocking: Blocking; stale: boolean }) {
  const textTone = stale || blocking.state === "unknown" ? "text-muted" : blocking.state === "paused" ? "text-paused" : "text-ink";
  const glyphTone = stale
    ? "text-muted"
    : { enabled: "text-ok", paused: "text-paused", disabled: "text-brass", unknown: "text-muted" }[blocking.state];
  const text =
    blocking.state === "paused" ? (
      <>
        paused · <span className="tabular-nums">{formatRemaining(blocking.remainingSeconds)}</span> left
      </>
    ) : (
      blocking.state
    );
  return (
    <span
      className={cn("inline-flex items-center gap-[0.45em] font-mono text-label leading-[1.4] font-medium tracking-normal", textTone)}
      data-state={blocking.state}
    >
      <svg className={cn("size-[10px] flex-none", glyphTone)} viewBox="0 0 10 10" aria-hidden="true">
        {blocking.state === "enabled" && <rect x="1" y="1" width="8" height="8" fill="currentColor" />}
        {blocking.state === "disabled" && <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.2" />}
        {blocking.state === "paused" && <path d="M1.5 1h2.5v8H1.5zM6 1h2.5v8H6z" fill="currentColor" />}
        {blocking.state === "unknown" && <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="1.6 1.4" />}
      </svg>
      {text}
    </span>
  );
}

/** A 0–100 scale with a needle: the proportion is read on the ticks, the number says it exactly. */
function PercentScale({ value }: { value: number }) {
  return (
    <span className="scale-ticks relative block h-1.5 border-b border-faint" aria-hidden="true">
      <span
        className="absolute inset-x-0 -bottom-px h-[3px] origin-left bg-brass group-data-[stale=true]/readings:bg-muted"
        style={{ transform: `scaleX(${Math.min(100, Math.max(0, value)) / 100})` }} />
    </span>
  );
}

/**
 * The age line: a ruler spanning one poll interval, filled by how old the Snapshot is. Fresh data
 * sweeps it every interval; data older than the interval overruns it and says so in words.
 */
export function AgeLine({ view, now }: { view: Pick<PiholeWidgetView, "status" | "takenAt" | "pollSeconds">; now: number }) {
  if (view.takenAt === undefined) {
    return (
      <div className="grid gap-2" data-stale="false">
        <p className="mono">no data yet</p>
      </div>
    );
  }
  const ageSeconds = (now - view.takenAt) / 1000;
  const stale = view.status !== "ok";
  const fill = stale ? 1 : Math.min(1, ageSeconds / view.pollSeconds);
  const label =
    view.status === "down"
      ? `down · last data ${formatAge(ageSeconds)}`
      : view.status === "auth_error"
        ? `invalid password · last data ${formatAge(ageSeconds)}`
        : view.status === "unknown"
          ? `checking… · last data ${formatAge(ageSeconds)}`
          : `updated ${formatAge(ageSeconds)}`;
  return (
    <div className="group/age grid gap-2" data-stale={stale}>
      <span
        className="scale-ticks relative block h-1.5 border-b border-faint [--tick-color:var(--color-rule)]"
        aria-hidden="true"
        style={{ ["--ticks" as string]: view.pollSeconds }}
      >
        <span
          className={cn(
            "absolute inset-x-0 -bottom-px h-0.5 origin-left bg-ink [transition:transform_1s_linear] motion-reduce:transition-none",
            "group-data-[stale=true]/age:stale-hatch group-data-[stale=true]/age:h-1.5 group-data-[stale=true]/age:transition-none",
          )}
          style={{ transform: `scaleX(${fill})` }}
        />
      </span>
      <p className="flex justify-between gap-3 text-muted">
        <span className="mono group-data-[stale=true]/age:text-danger">{label}</span>
        <time className="mono" dateTime={new Date(view.takenAt).toISOString()}>
          {formatClock(view.takenAt)}
        </time>
      </p>
    </div>
  );
}

export function PiholeWidget({
  view,
  now,
  onPause,
  onResume,
}: {
  view: PiholeWidgetView;
  now: number;
  onPause: (minutes: 5 | 15 | 30) => void;
  onResume: () => void;
}) {
  const snap = view.snapshot;
  const stale = view.status !== "ok";
  const blockedReason = view.status === "ok" ? undefined : ACTION_BLOCKED_REASON[view.status];
  const reasonId = `${view.title}-actions-reason`;
  const paused = snap?.blocking.state === "paused" || snap?.blocking.state === "disabled";

  return (
    <Card asChild>
    <article className="grid content-start gap-4 p-4" data-status={view.status} aria-labelledby={`${view.title}-title`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${view.title}-title`} className="text-body leading-[1.3] font-[650]">
            {view.title}
          </h2>
          <p className="text-label text-muted">{view.instanceName}</p>
        </div>
        <StatusMark status={view.status} />
      </header>

      <Readings stale={stale}>
        {/* Blocking leads: one compact row, label left, value right, at label size. */}
        <div
          className="col-span-full flex min-w-0 items-baseline justify-between gap-3 border-b border-rule pb-3"
          data-blocking={snap?.blocking.state ?? "unknown"}
        >
          <ReadingLabel>Blocking</ReadingLabel>
          <dd className="grid gap-2">
            <BlockingBadge blocking={snap?.blocking ?? { state: "unknown" }} stale={stale} />
          </dd>
        </div>
        <Reading label="Total queries, 24 h">
          <ReadingValue>{snap ? formatCount(snap.queriesTotal) : "—"}</ReadingValue>
        </Reading>
        <Reading label="Blocked, 24 h">
          <ReadingValue unit="%">{snap ? formatPercent(snap.percentBlocked) : "—"}</ReadingValue>
          {snap ? <PercentScale value={snap.percentBlocked} /> : null}
        </Reading>
      </Readings>

      <AgeLine view={view} now={now} />

      {view.actionsEnabled ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-rule pt-3 narrow:not-has-[>p]:flex-nowrap narrow:not-has-[>p]:gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Pause blocking for">
            <span className="mr-1 text-label font-[550] narrow:hidden" aria-hidden="true">
              Pause
            </span>
            {([5, 15, 30] as const).map((m) => (
              <Button
                key={m}
                type="button"
                variant="action"
                disabled={!!blockedReason}
                aria-describedby={blockedReason ? reasonId : undefined}
                onClick={() => onPause(m)}
              >
                {m} min
              </Button>
            ))}
          </div>
          {/* Resume's slot is always there, at the row's end, so showing Resume moves nothing. */}
          <div
            className={cn(
              "invisible ml-auto opacity-0 [transition:opacity_150ms_var(--ease-out),visibility_0s_linear_150ms]",
              "data-visible:visible data-visible:opacity-100 data-visible:[transition:opacity_150ms_var(--ease-out),visibility_0s]",
              "motion-reduce:transition-none motion-reduce:data-visible:transition-none",
            )}
            data-visible={paused || undefined}
            inert={!paused}
          >
            <Button
              type="button"
              variant="resume"
              disabled={!!blockedReason}
              aria-describedby={blockedReason ? reasonId : undefined}
              onClick={onResume}
            >
              Resume
            </Button>
          </div>
          {blockedReason ? (
            <p id={reasonId} className="basis-full text-label text-muted">
              {blockedReason}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
    </Card>
  );
}

/** A Widget's readings: a two-column list over a hairline. Stale readings stay, in muted ink. */
export function Readings({ stale, children }: { stale: boolean; children: React.ReactNode }) {
  return (
    <dl className="group/readings grid grid-cols-2 gap-4 border-t border-rule pt-3" data-stale={stale}>
      {children}
    </dl>
  );
}

function ReadingLabel({ children }: { children: React.ReactNode }) {
  return <dt className="text-label text-muted">{children}</dt>;
}

export function Reading({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1">
      <ReadingLabel>{label}</ReadingLabel>
      <dd className="grid gap-2">{children}</dd>
    </div>
  );
}

/** A number in mono at reading size, with its unit smaller and muted. */
export function ReadingValue({ unit, children }: { unit?: string; children: React.ReactNode }) {
  return (
    <span className="font-mono text-reading leading-[1.1] font-[450] tracking-[-0.03em] tabular-nums slashed-zero group-data-[stale=true]/readings:text-muted">
      {children}
      {unit ? <span className="ml-[0.1em] text-[0.6em] tracking-normal text-muted">{unit}</span> : null}
    </span>
  );
}
