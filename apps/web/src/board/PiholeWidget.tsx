import { formatAge, formatClock, formatCount, formatPercent, formatRemaining } from "./format";
import type { Blocking, PiholeWidgetView, Status } from "./view";

const STATUS_TEXT: Record<Status, string> = {
  ok: "ok",
  down: "down",
  auth_error: "invalid password",
  unknown: "checking…",
};

const ACTION_BLOCKED_REASON: Record<Exclude<Status, "ok">, string> = {
  down: "Actions are unavailable while the Instance is down.",
  auth_error: "Actions are unavailable until the password is replaced.",
  unknown: "Actions wait for the first check to finish.",
};

/** Shape carries the status as much as colour does: dot, crossed square, triangle, dashed ring. */
export function StatusMark({ status }: { status: Status }) {
  return (
    <span className="status-mark" data-status={status}>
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
    </span>
  );
}

function BlockingBadge({ blocking }: { blocking: Blocking }) {
  const text =
    blocking.state === "paused" ? (
      <>
        paused · <span className="mono-num">{formatRemaining(blocking.remainingSeconds)}</span> left
      </>
    ) : (
      blocking.state
    );
  return (
    <span className="badge" data-state={blocking.state}>
      <svg className="badge-glyph" viewBox="0 0 10 10" aria-hidden="true">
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
    <span className="percent-scale" aria-hidden="true">
      <span className="percent-fill" style={{ transform: `scaleX(${Math.min(100, Math.max(0, value)) / 100})` }} />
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
      <div className="age" data-stale="false">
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
    <div className="age" data-stale={stale}>
      <span className="age-scale" aria-hidden="true" style={{ ["--ticks" as string]: view.pollSeconds }}>
        <span className="age-fill" style={{ transform: `scaleX(${fill})` }} />
      </span>
      <p className="age-text">
        <span className="mono">{label}</span>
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
    <article className="widget" data-status={view.status} aria-labelledby={`${view.title}-title`}>
      <header className="widget-head">
        <div>
          <h2 id={`${view.title}-title`}>{view.title}</h2>
          <p className="widget-instance">{view.instanceName}</p>
        </div>
        <StatusMark status={view.status} />
      </header>

      <dl className="readings" data-stale={stale}>
        <div className="reading reading-lead" data-blocking={snap?.blocking.state ?? "unknown"}>
          <dt>Blocking</dt>
          <dd>{snap ? <BlockingBadge blocking={snap.blocking} /> : <BlockingBadge blocking={{ state: "unknown" }} />}</dd>
        </div>
        <div className="reading">
          <dt>Total queries, 24 h</dt>
          <dd>
            <span className="value">{snap ? formatCount(snap.queriesTotal) : "—"}</span>
          </dd>
        </div>
        <div className="reading">
          <dt>Blocked, 24 h</dt>
          <dd>
            <span className="value">
              {snap ? formatPercent(snap.percentBlocked) : "—"}
              <span className="unit">%</span>
            </span>
            {snap ? <PercentScale value={snap.percentBlocked} /> : null}
          </dd>
        </div>
      </dl>

      <AgeLine view={view} now={now} />

      {view.actionsEnabled ? (
        <div className="widget-actions">
          <div className="pause" role="group" aria-label="Pause blocking for">
            <span className="pause-label" aria-hidden="true">
              Pause
            </span>
            {([5, 15, 30] as const).map((m) => (
              <button
                key={m}
                type="button"
                className="button button-action"
                disabled={!!blockedReason}
                aria-describedby={blockedReason ? reasonId : undefined}
                onClick={() => onPause(m)}
              >
                {m} min
              </button>
            ))}
          </div>
          {/* Resume's slot is always there, at the row's end, so showing Resume moves nothing. */}
          <div className="resume-slot" data-visible={paused || undefined} inert={!paused}>
            <button
              type="button"
              className="button button-resume"
              disabled={!!blockedReason}
              aria-describedby={blockedReason ? reasonId : undefined}
              onClick={onResume}
            >
              Resume
            </button>
          </div>
          {blockedReason ? (
            <p id={reasonId} className="actions-reason">
              {blockedReason}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
