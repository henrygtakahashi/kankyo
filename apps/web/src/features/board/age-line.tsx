import { useEffect, useRef, useState } from "react";
import type * as React from "react";
import { cn } from "@/lib/utils";
import { formatAge, formatAgeSpoken, formatClock } from "./format";
import { STATUS_TEXT } from "./status-mark";
import type { Status, StatusDetail } from "./view";

/** What the age line needs: the Status, when the Snapshot was taken, and the Instance it is from. */
export interface AgeLineView {
  status: Status;
  statusDetail?: StatusDetail | null;
  /** When the Snapshot was taken (ms since epoch); undefined when there is none yet. */
  takenAt: number | undefined;
  pollSeconds: number;
  instanceName: string;
  /** Where the Instance's page is, for the "certificate changed" link. */
  instanceHref?: string;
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
export function AgeLine({ view, now }: { view: AgeLineView; now: number }) {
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
function CertificateChanged({ view }: { view: Pick<AgeLineView, "instanceName" | "instanceHref"> }) {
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
