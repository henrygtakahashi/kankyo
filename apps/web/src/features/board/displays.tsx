import type { DeclaredDataPoint, ListRow, StatusValue } from "@kankyo/core";
import type * as React from "react";
import { cn } from "@/lib/utils";
import { formatCount, formatPercent, formatRemaining } from "./format";
import { statusNow } from "./view";

/**
 * The three Displays a Widget draws a Data point with (ADR-0011): `number`, `status_badge` and
 * `list`. What a reading looks like follows from its Display and its value kind, never from its
 * App, so a new App needs only its declaration.
 */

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

/** One reading: its label over its value, in one cell of the two columns (or across both). */
export function Reading({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1", wide && "col-span-full")}>
      <ReadingLabel>{label}</ReadingLabel>
      <dd className="grid gap-2">{children}</dd>
    </div>
  );
}

/**
 * A number in mono at reading size, with its unit smaller and muted. A narrow non-breaking space
 * (U+202F) comes before every unit, "%" included ("8,5 %"): drawn and spoken, and the unit never
 * wraps away.
 */
export function ReadingValue({ unit, children }: { unit?: string | undefined; children: React.ReactNode }) {
  return (
    <span className="font-mono text-reading leading-[1.1] font-[450] tracking-[-0.03em] tabular-nums slashed-zero group-data-[stale=true]/readings:text-muted">
      {children}
      {unit ? (
        <>
          {/* At the number's size but in the sans face, where it is narrow: a mono font draws
              even this space a full character wide, and at the unit's size it all but vanishes. */}
          <span className="font-sans">{"\u202f"}</span>
          <span className="text-[0.6em] tracking-normal text-muted">{unit}</span>
        </>
      ) : null}
    </span>
  );
}

/** A 0–100 scale with a needle: the proportion is read on the ticks, the number says it exactly. */
function PercentScale({ value }: { value: number }) {
  return (
    <span className="scale-ticks relative block h-1.5 border-b border-faint" aria-hidden="true">
      <span
        className="absolute inset-x-0 -bottom-px h-[3px] origin-left bg-brass group-data-[stale=true]/readings:bg-muted"
        style={{ transform: `scaleX(${Math.min(100, Math.max(0, value)) / 100})` }}
      />
    </span>
  );
}

type Glyph = "filled-square" | "hollow-square" | "bars" | "dashed-ring";

/**
 * How each status word looks: a glyph and its tone. Tone is never the only signal: the glyph and
 * the word carry it. A word not listed here is drawn plainly, with a hollow square in ink.
 */
const STATUS_LOOK: Record<string, { glyph: Glyph; tone: string }> = {
  enabled: { glyph: "filled-square", tone: "text-ok" },
  disabled: { glyph: "hollow-square", tone: "text-brass" },
  paused: { glyph: "bars", tone: "text-paused" },
  unknown: { glyph: "dashed-ring", tone: "text-muted" },
};
const PLAIN_LOOK = { glyph: "hollow-square", tone: "text-ink" } as const;

/**
 * A status as a glyph and words. A status with time left (a pause) says it, counting down, in its
 * own tone. Stale data mutes it all: an old pause never looks live.
 */
function StatusBadge({ status, stale }: { status: StatusValue; stale: boolean }) {
  const look = STATUS_LOOK[status.value] ?? PLAIN_LOOK;
  const timed = status.remainingSeconds !== undefined;
  const textTone = stale || status.value === "unknown" ? "text-muted" : timed ? look.tone : "text-ink";
  const glyphTone = stale ? "text-muted" : look.tone;
  return (
    <span
      className={cn("inline-flex items-center gap-[0.45em] font-mono text-label leading-[1.4] font-medium tracking-normal", textTone)}
      data-state={status.value}
    >
      <svg className={cn("size-[10px] flex-none", glyphTone)} viewBox="0 0 10 10" aria-hidden="true">
        {look.glyph === "filled-square" && <rect x="1" y="1" width="8" height="8" fill="currentColor" />}
        {look.glyph === "hollow-square" && <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.2" />}
        {look.glyph === "bars" && <path d="M1.5 1h2.5v8H1.5zM6 1h2.5v8H6z" fill="currentColor" />}
        {look.glyph === "dashed-ring" && <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="1.6 1.4" />}
      </svg>
      {timed ? (
        <>
          {status.value} · <span className="tabular-nums">{formatRemaining(status.remainingSeconds!)}</span> left
        </>
      ) : (
        status.value
      )}
    </span>
  );
}

/** A number as its kind reads it: a percent to one decimal, anything else as a whole count. */
const formatNumber = (kind: DeclaredDataPoint["kind"], value: number) => (kind === "percent" ? formatPercent(value) : formatCount(value));

/**
 * One declared Data point, drawn by its Display. A `status_badge` is one compact row across the
 * Widget, label left and value right, with a hairline under it; a `number` takes one of the two
 * columns, a percent with its 0–100 scale; a `list` runs across both. Not read yet: a dash.
 */
export function DataPointReading({ point, stale, ageSeconds }: { point: DeclaredDataPoint; stale: boolean; ageSeconds: number }) {
  const { value } = point;
  if (point.display === "status_badge") {
    const status = value !== null && typeof value === "object" && "value" in value ? statusNow(value, ageSeconds) : { value: "unknown" };
    return (
      <div className="col-span-full flex min-w-0 items-baseline justify-between gap-3 border-b border-rule pb-3" data-status-value={status.value}>
        <ReadingLabel>{point.label}</ReadingLabel>
        <dd className="grid gap-2">
          <StatusBadge status={status} stale={stale} />
        </dd>
      </div>
    );
  }
  if (point.display === "list") {
    return (
      <Reading label={point.label} wide>
        {Array.isArray(value) && value.length > 0 ? (
          <ul className="grid gap-1 text-label">
            {(value as readonly ListRow[]).map((row) => (
              // Plain rows for now: the Disks rows and their scales are designed in slice 2, ticket 04.
              <li key={row.label} className="flex min-w-0 items-baseline justify-between gap-3">
                <span className="mono min-w-0 truncate text-ink">{row.label}</span>{" "}
                <span className="mono flex-none tabular-nums slashed-zero">
                  {formatNumber(point.unit === "%" ? "percent" : "count", row.value)}
                  {point.unit ? <span className="text-muted">{`\u202f${point.unit}`}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <ReadingValue>—</ReadingValue>
        )}
      </Reading>
    );
  }
  return (
    <Reading label={point.label}>
      {typeof value === "number" ? (
        <>
          <ReadingValue unit={point.unit}>{formatNumber(point.kind, value)}</ReadingValue>
          {point.kind === "percent" ? <PercentScale value={value} /> : null}
        </>
      ) : (
        <ReadingValue>—</ReadingValue>
      )}
    </Reading>
  );
}
