import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { StatusGlyph, type GlyphShape } from "../../components/status-glyph";
import { formatAge, formatAgeSpoken, formatClock, formatCount, formatPercent, formatRemaining } from "./format";
import type { Blocking, PiholeWidgetView, Placeholder, Status } from "./view";

const STATUS_TEXT: Record<Status, string> = {
  ok: "ok",
  down: "down",
  auth_error: "invalid password",
  unknown: "checking…",
};

const STATUS_TONE = { ok: "ok", down: "danger", auth_error: "danger", unknown: "muted" } as const;

const STATUS_SHAPE: Record<Status, GlyphShape> = { ok: "dot", down: "crossed-square", auth_error: "triangle", unknown: "dashed-ring" };

const ACTION_BLOCKED_REASON: Record<Exclude<Status, "ok">, string> = {
  down: "Actions are unavailable while the Instance is down.",
  auth_error: "Actions are unavailable until the password is replaced.",
  unknown: "Actions wait for the check to finish.",
};

/** Shape carries the status as much as colour does: dot, crossed square, triangle, dashed ring. */
export function StatusMark({ status }: { status: Status }) {
  return (
    <Badge tone={STATUS_TONE[status]} data-status={status}>
      <StatusGlyph shape={STATUS_SHAPE[status]} />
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
 * Below these widths of the age line (rem, so they follow the text size), a failure state's words
 * don't fit beside the clock even at their longest ("59 min ago"): they drop "last data" (and the
 * certificate case its "down", which the Status mark already says) and the clock steps aside. Both
 * stay for screen readers. Literal class names, so Tailwind sees them.
 */
const NARROW: Record<Exclude<Status, "ok">, string> = {
  down: "@max-[19rem]/age:sr-only",
  auth_error: "@max-[25rem]/age:sr-only",
  unknown: "@max-[21.5rem]/age:sr-only",
};
const NARROW_CERTIFICATE = "@max-[30rem]/age:sr-only";

/** " · " drawn, ", " spoken. */
function Separator() {
  return (
    <>
      <span aria-hidden="true"> · </span>
      <span className="sr-only">, </span>
    </>
  );
}

/** "4 min ago" drawn, "4 minutes ago" spoken. */
function Age({ seconds }: { seconds: number }) {
  return (
    <>
      <span aria-hidden="true">{formatAge(seconds)}</span>
      <span className="sr-only">{formatAgeSpoken(seconds)}</span>
    </>
  );
}

/**
 * The age line: a ruler spanning one poll interval, filled by how old the Snapshot is. Fresh data
 * sweeps it every interval; data older than the interval overruns it and says so in words. A
 * failure (down, invalid password) hatches it in the danger tone; checking… is a quiet dashed
 * line, since it isn't a failure. The words never wrap: where the Widget is narrow they shorten.
 */
export function AgeLine({
  view,
  now,
}: {
  view: Pick<PiholeWidgetView, "status" | "statusDetail" | "takenAt" | "pollSeconds" | "instanceName" | "instanceHref">;
  now: number;
}) {
  if (view.takenAt === undefined) {
    return (
      <div className="grid gap-2" data-stale="false">
        <p className="mono">no data yet</p>
      </div>
    );
  }
  // Never below zero: a Snapshot can read a little newer than a clock that ticks once a second.
  const ageSeconds = Math.max(0, (now - view.takenAt) / 1000);
  const tone = view.status === "ok" ? "fresh" : view.status === "unknown" ? "checking" : "failure";
  const fill = tone === "fresh" ? Math.min(1, ageSeconds / view.pollSeconds) : tone === "failure" ? 1 : 0;
  const certificate = view.status === "down" && view.statusDetail === "certificate_changed";
  const narrow = view.status === "ok" ? undefined : certificate ? NARROW_CERTIFICATE : NARROW[view.status];
  const lastData = <span className={narrow}>last data </span>;
  const words: React.ReactNode =
    view.status === "ok" ? (
      <>
        updated <Age seconds={ageSeconds} />
      </>
    ) : certificate ? (
      <>
        <span className={narrow}>
          down
          <Separator />
        </span>
        <CertificateChanged view={view} />
        <Separator />
        {lastData}
        <Age seconds={ageSeconds} />
      </>
    ) : (
      <>
        {STATUS_TEXT[view.status]}
        <Separator />
        {lastData}
        <Age seconds={ageSeconds} />
      </>
    );
  const clock = formatClock(view.takenAt);
  return (
    <div className="group/age @container/age grid gap-2" data-stale={tone !== "fresh"} data-tone={tone}>
      <span
        className={cn(
          "relative block h-1.5 border-b",
          tone === "checking" ? "border-dashed border-muted" : "scale-ticks border-faint [--tick-color:var(--color-rule)]",
        )}
        aria-hidden="true"
        style={{ ["--ticks" as string]: view.pollSeconds }}
      >
        {/* Keyed by its Snapshot and tone: a new Snapshot starts it afresh, so it snaps back
            rather than sweeping backward, and a failure stops a sweep under way. */}
        <AgeFill
          key={`${view.takenAt}-${tone}`}
          fill={fill}
          remainingMs={tone === "fresh" ? (view.pollSeconds - ageSeconds) * 1000 : 0}
          className={cn(
            "absolute inset-x-0 -bottom-px h-0.5 origin-left bg-ink [transition:transform_1s_linear] motion-reduce:transition-none",
            "group-data-[tone=failure]/age:stale-hatch group-data-[tone=failure]/age:h-1.5 group-data-[tone=failure]/age:transition-none",
            "group-data-[tone=checking]/age:hidden",
          )}
        />
      </span>
      <p className="flex justify-between gap-3 text-muted">
        <span className="mono min-w-0 whitespace-nowrap group-data-[tone=failure]/age:text-danger" title={clock}>
          {words}
        </span>
        <time className={cn("mono flex-none", narrow)} dateTime={new Date(view.takenAt).toISOString()}>
          {clock}
        </time>
      </p>
    </div>
  );
}

/** True when the browser can run the sweep and the owner hasn't asked for reduced motion. */
const canSweep = () =>
  typeof HTMLElement.prototype.animate === "function" &&
  !(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

/**
 * The age line's fill. While the data is fresh it is one linear sweep per Snapshot, from its age
 * on arrival to full at the end of the interval, run by the browser: redrawing it on every 1 s
 * tick made it stop and start. With reduced motion, or once full, it steps with the clock.
 */
function AgeFill({ fill, remainingMs, className }: { fill: number; remainingMs: number; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Fixed on arrival: later ticks must not restart or retarget the sweep.
  const [sweep] = useState(() => (remainingMs > 0 && canSweep() ? { from: fill, duration: remainingMs } : undefined));
  useEffect(() => {
    if (!sweep || !ref.current) return;
    const animation = ref.current.animate([{ transform: `scaleX(${sweep.from})` }, { transform: "scaleX(1)" }], {
      duration: sweep.duration,
      easing: "linear",
      fill: "forwards",
    });
    return () => animation.cancel();
  }, [sweep]);
  return <span ref={ref} className={className} style={{ transform: `scaleX(${sweep ? sweep.from : fill})` }} />;
}

/**
 * "certificate changed" in the age line, as the link to the Instance's page, where the trusted and
 * the presented fingerprints are compared. It only goes there; trusting stays the owner's press.
 * Its hit area reaches 24 px tall without making the line any taller.
 */
function CertificateChanged({ view }: { view: Pick<PiholeWidgetView, "instanceName" | "instanceHref"> }) {
  if (!view.instanceHref) return <>certificate changed</>;
  return (
    <a
      href={`${view.instanceHref}?review=certificate`}
      aria-label={`Review certificate for ${view.instanceName}`}
      className="relative rounded-sm whitespace-nowrap text-inherit underline decoration-1 underline-offset-[0.2em] after:absolute after:-inset-x-0.5 after:-inset-y-1.5 hover:text-ink"
    >
      certificate changed
    </a>
  );
}

export function PiholeWidget({
  view,
  now,
  onPause,
  onResume,
  onRemove,
  busy,
  failure,
}: {
  view: PiholeWidgetView;
  now: number;
  /** The Action that is out: its button shows busy and none can be pressed until it answers. */
  busy?: 5 | 15 | 30 | "resume" | undefined;
  /** Why the last Action failed, in words; cleared by the next one that works. */
  failure?: string | undefined;
  /** Removes a placeholder entry; without it, placeholders show no Remove. */
  onRemove?: (placeholder: Placeholder) => void;
  /** Without both handlers the Widget shows no Actions. */
  onPause?: (minutes: 5 | 15 | 30) => void;
  onResume?: () => void;
}) {
  const snap = view.snapshot;
  const stale = view.status !== "ok";
  const blockedReason = view.status === "ok" ? undefined : ACTION_BLOCKED_REASON[view.status];
  // Ids from React, not the title: two Widgets may share a title ("DNS" for every Pi-hole).
  const reasonId = useId();
  const paused = snap?.blocking.state === "paused" || snap?.blocking.state === "disabled";
  // Buttons that can't be pressed stay focusable while an Action is out or focus is in the row,
  // so the pressed one keeps keyboard focus even when the Instance comes back checking…; once
  // focus leaves the row, blocked buttons drop out of the Tab order again.
  const [rowFocused, setRowFocused] = useState(false);
  const holdFocus = busy !== undefined || rowFocused;
  const firstPause = useRef<HTMLButtonElement>(null);
  const resumeFocused = useRef(false);
  // Resume leaves when blocking resumes; if it held focus, focus goes to the first Pause button
  // instead of falling back to the page.
  useLayoutEffect(() => {
    if (!paused && resumeFocused.current) {
      resumeFocused.current = false;
      firstPause.current?.focus();
    }
  }, [paused]);

  return (
    <Card render={<article />} className="grid content-start gap-4 p-4" data-status={view.status} aria-label={`${view.title}, ${view.instanceName}`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-body leading-[1.3] font-[650]">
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
          {snap ? <ReadingValue unit="%">{formatPercent(snap.percentBlocked)}</ReadingValue> : <ReadingValue>—</ReadingValue>}
          {snap ? <PercentScale value={snap.percentBlocked} /> : null}
        </Reading>
      </Readings>

      {view.placeholders?.length ? (
        <div className="grid gap-2">
          {view.placeholders.map((p) => (
            <PlaceholderEntry key={`${p.entry}-${p.position}`} placeholder={p} onRemove={onRemove} />
          ))}
        </div>
      ) : null}

      <AgeLine view={view} now={now} />

      {view.actionsEnabled && onPause && onResume ? (
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-rule pt-3 narrow:not-has-[>p]:flex-nowrap narrow:not-has-[>p]:gap-2"
          onFocus={() => setRowFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setRowFocused(false);
          }}
        >
          <div className="flex items-center gap-1" role="group" aria-label="Pause blocking for">
            <span className="mr-1 text-label font-[550] narrow:hidden" aria-hidden="true">
              Pause
            </span>
            {([5, 15, 30] as const).map((m, i) => (
              <Button
                key={m}
                ref={i === 0 ? firstPause : undefined}
                type="button"
                variant="action"
                disabled={!!blockedReason || busy !== undefined}
                focusableWhenDisabled={holdFocus}
                aria-busy={busy === m || undefined}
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
            onFocus={() => (resumeFocused.current = true)}
            onBlur={() => (resumeFocused.current = false)}
          >
            <Button
              type="button"
              variant="resume"
              disabled={!!blockedReason || busy !== undefined}
              focusableWhenDisabled={holdFocus}
              aria-busy={busy === "resume" || undefined}
              aria-describedby={blockedReason ? reasonId : undefined}
              onClick={onResume}
            >
              Resume
            </Button>
          </div>
          {/* Always there, so a failure is announced when its words arrive. */}
          <p role="status" className="flex basis-full items-baseline gap-[0.45em] text-label text-danger empty:hidden">
            {failure ? (
              <>
                <StatusGlyph shape="triangle" />
                {failure}
              </>
            ) : null}
          </p>
          {blockedReason ? (
            <p id={reasonId} className="basis-full text-label text-muted">
              {blockedReason}
            </p>
          ) : null}
        </div>
      ) : !view.actionsEnabled && view.instanceHref ? (
        // Where the Action row would be: why there is none, and the way to the switch.
        <p className="border-t border-rule pt-3 text-label text-muted">
          Actions are off.{" "}
          <a
            href={`${view.instanceHref}#actions`}
            aria-label={`Allow Actions for ${view.instanceName}`}
            className="font-medium text-ink underline decoration-rule decoration-1 underline-offset-[0.2em] hover:decoration-ink"
          >
            Allow Actions
          </a>
        </p>
      ) : null}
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

/**
 * A Widget entry whose key Kankyō no longer declares (ADR-0011): a dashed box with the stored key,
 * "no longer available" and Remove. An Action placeholder is never a button: only Remove presses.
 */
function PlaceholderEntry({ placeholder, onRemove }: { placeholder: Placeholder; onRemove?: (placeholder: Placeholder) => void }) {
  return (
    <div
      role="group"
      aria-label={placeholder.key}
      className="grid gap-1 rounded-sm border border-dashed border-faint px-3 py-2"
      data-placeholder={placeholder.entry}
    >
      <span className="mono break-all text-ink">{placeholder.key}</span>
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-label text-muted">no longer available</span>
        {onRemove ? (
          <button
            type="button"
            aria-label={`Remove ${placeholder.key}`}
            className="-my-1 inline-flex min-h-6 min-w-6 items-center rounded-sm px-1 text-label font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:text-danger"
            onClick={() => onRemove(placeholder)}
          >
            Remove
          </button>
        ) : null}
      </span>
    </div>
  );
}
