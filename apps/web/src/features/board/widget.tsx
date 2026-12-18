import type { BoardWidget } from "@kankyo/core";
import type * as React from "react";
import { Card } from "@/components/ui/card";
import { AgeLine } from "./age-line";
import { DataPointReading, Readings } from "./displays";
import { StatusMark } from "./status-mark";
import { instanceHrefOf, placeholdersOf, takenAtOf, type Placeholder } from "./view";

/**
 * Any Widget, drawn from what the Board says about it (ADR-0011): the frame, its title and its
 * Instance's name, the Status mark, the readings in the order the Widget stores its Data points,
 * each by its Display, the placeholders for entries Kankyō no longer declares, and the age line.
 * Its App's own part, such as Pi-hole's Actions row, comes in as `actions`, under everything else.
 */
export function Widget({
  widget,
  now,
  onRemove,
  actions,
}: {
  widget: BoardWidget;
  now: number;
  /** Removes a placeholder entry; without it, placeholders show no Remove. */
  onRemove?: ((placeholder: Placeholder) => void) | undefined;
  /** The App's part of the Widget, drawn last. */
  actions?: React.ReactNode;
}) {
  const stale = widget.status !== "ok";
  const takenAt = takenAtOf(widget);
  const ageSeconds = takenAt === undefined ? 0 : (now - takenAt) / 1000;
  const placeholders = placeholdersOf(widget);
  return (
    <Card
      render={<article />}
      className="grid content-start gap-4 p-4"
      data-status={widget.status}
      aria-label={`${widget.title}, ${widget.instance.name}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-body leading-[1.3] font-[650]">{widget.title}</h2>
          <p className="text-label text-muted">{widget.instance.name}</p>
        </div>
        <StatusMark status={widget.status} />
      </header>

      <Readings stale={stale}>
        {widget.dataPoints.map((point) =>
          "placeholder" in point ? null : <DataPointReading key={point.key} point={point} stale={stale} ageSeconds={ageSeconds} />,
        )}
      </Readings>

      {placeholders.length ? (
        <div className="grid gap-2">
          {placeholders.map((p) => (
            <PlaceholderEntry key={`${p.entry}-${p.position}`} placeholder={p} onRemove={onRemove} />
          ))}
        </div>
      ) : null}

      <AgeLine
        view={{
          status: widget.status,
          statusDetail: widget.statusDetail,
          takenAt,
          pollSeconds: widget.pollSeconds,
          instanceName: widget.instance.name,
          instanceHref: instanceHrefOf(widget),
        }}
        now={now}
      />

      {actions}
    </Card>
  );
}

/**
 * A Widget entry whose key Kankyō no longer declares (ADR-0011): a dashed box with the stored key,
 * "no longer available" and Remove. An Action placeholder is never a button: only Remove presses.
 */
function PlaceholderEntry({ placeholder, onRemove }: { placeholder: Placeholder; onRemove?: ((placeholder: Placeholder) => void) | undefined }) {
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
