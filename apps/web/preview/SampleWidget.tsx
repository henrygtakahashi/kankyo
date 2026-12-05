/**
 * Preview-only Widget for Apps Kankyō doesn't integrate yet, so the Board's layout can be judged
 * with several Widgets. Synthetic content; built from the same parts as the real Pi-hole Widget.
 */
import { AgeLine, StatusMark } from "../src/board/PiholeWidget";
import type { Status } from "../src/board/view";

export interface SampleWidgetView {
  title: string;
  instanceName: string;
  status: Status;
  takenAt: number;
  pollSeconds: number;
  readings?: { label: string; value: string; unit?: string }[];
  list?: { name: string; state: "running" | "exited" | "restarting"; detail: string }[];
}

export function SampleWidget({ view, now }: { view: SampleWidgetView; now: number }) {
  const stale = view.status !== "ok";
  const id = `sample-${view.title}`;
  return (
    <article className="widget" data-status={view.status} aria-labelledby={id}>
      <header className="widget-head">
        <div>
          <h2 id={id}>{view.title}</h2>
          <p className="widget-instance">{view.instanceName}</p>
        </div>
        <StatusMark status={view.status} />
      </header>

      {view.readings ? (
        <dl className="readings" data-stale={stale}>
          {view.readings.map((r) => (
            <div className="reading" key={r.label}>
              <dt>{r.label}</dt>
              <dd>
                <span className="value">
                  {r.value}
                  {r.unit ? <span className="unit">{r.unit}</span> : null}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {view.list ? (
        <ul className="sample-list" data-stale={stale}>
          {view.list.map((item) => (
            <li key={item.name}>
              <span className="sample-name">{item.name}</span>
              <span className="badge" data-state={item.state === "running" ? "enabled" : "disabled"}>
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  {item.state === "running" ? (
                    <rect x="1" y="1" width="8" height="8" fill="currentColor" />
                  ) : (
                    <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.2" />
                  )}
                </svg>
                {item.state}
              </span>
              <span className="sample-detail mono">{item.detail}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <AgeLine view={view} now={now} />
    </article>
  );
}
