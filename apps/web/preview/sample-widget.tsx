/**
 * Preview-only Widget for Apps Kankyō doesn't integrate yet, so the Board's layout can be judged
 * with several Widgets. Synthetic content; built from the same parts as the real Pi-hole Widget.
 */
import { Card } from "@/components/ui/card";
import { AgeLine, Reading, Readings, ReadingValue, StatusMark, type Status } from "../src/features/board";

export interface SampleWidgetView {
  title: string;
  instanceName: string;
  status: Status;
  takenAt: number;
  pollSeconds: number;
  /** `of` is a denominator ("3/3"), drawn right after the number; `unit` follows a space. */
  readings?: { label: string; value: string; unit?: string; of?: string }[];
  list?: { name: string; state: "running" | "exited" | "restarting"; detail: string }[];
}

export function SampleWidget({ view, now }: { view: SampleWidgetView; now: number }) {
  const stale = view.status !== "ok";
  const id = `sample-${view.title}`;
  return (
    <Card render={<article />} className="grid content-start gap-4 p-4" data-status={view.status} aria-labelledby={id}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id={id} className="text-body leading-[1.3] font-[650]">
            {view.title}
          </h2>
          <p className="text-label text-muted">{view.instanceName}</p>
        </div>
        <StatusMark status={view.status} />
      </header>

      {view.readings ? (
        <Readings stale={stale}>
          {view.readings.map((r) => (
            <Reading key={r.label} label={r.label}>
              <ReadingValue unit={r.unit}>
                {r.value}
                {r.of ? <span className="text-[0.6em] tracking-normal text-muted">/{r.of}</span> : null}
              </ReadingValue>
            </Reading>
          ))}
        </Readings>
      ) : null}

      {view.list ? (
        <ul className="grid border-t border-rule pt-1" data-stale={stale}>
          {view.list.map((item) => (
            <li
              key={item.name}
              className="grid grid-cols-[minmax(0,1fr)_auto_minmax(7rem,max-content)] items-center gap-3 border-b border-rule py-2 text-label last:border-b-0 narrow:grid-cols-[minmax(0,1fr)_auto]"
            >
              <span>{item.name}</span>
              <span
                className="inline-flex items-center gap-[0.45em] font-mono text-meta leading-[1.4] font-medium text-ink"
                data-state={item.state === "running" ? "enabled" : "disabled"}
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  aria-hidden="true"
                  className={item.state === "running" ? "text-ok" : "text-brass"}
                >
                  {item.state === "running" ? (
                    <rect x="1" y="1" width="8" height="8" fill="currentColor" />
                  ) : (
                    <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.2" />
                  )}
                </svg>
                {item.state}
              </span>
              <span className="mono text-right whitespace-nowrap text-muted narrow:hidden">{item.detail}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <AgeLine view={view} now={now} />
    </Card>
  );
}
