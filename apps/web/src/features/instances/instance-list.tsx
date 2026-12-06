import type { InstanceStatus, InstanceView } from "@kankyo/core";
import { appName } from "@kankyo/core";
import { useId } from "react";
import { copy } from "../../lib/copy";
import { LiveStatus } from "./live-status";
import { ResultMark } from "./outcome";

const clock = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });

/**
 * Every Instance, one per row over hairlines: its name (a link to its page), App and URL, and its
 * live Status with the age of its data; the last connection test follows, quieter, as a secondary
 * fact. A Status that didn't load is left out rather than guessed. Empty, it says how to start.
 */
export function InstanceList({
  instances,
  statuses,
  now,
}: {
  instances: InstanceView[];
  statuses: InstanceStatus[] | undefined;
  now: number;
}) {
  if (instances.length === 0) {
    return (
      <div className="max-w-[34rem] rounded-sm border border-rule px-6 py-4">
        <h2 className="text-heading font-semibold">{copy.instances.emptyTitle}</h2>
        <p className="mt-1 text-pretty text-muted">{copy.instances.emptyBody}</p>
      </div>
    );
  }
  return (
    <ul className="border-t border-rule" aria-label={copy.instances.title}>
      {instances.map((instance) => (
        <Row key={instance.id} instance={instance} live={statuses?.find((s) => s.instanceId === instance.id)} now={now} />
      ))}
    </ul>
  );
}

function Row({ instance, live, now }: { instance: InstanceView; live: InstanceStatus | undefined; now: number }) {
  const nameId = useId();
  const testId = useId();
  return (
    <li
      aria-labelledby={nameId}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-rule py-3 narrow:grid-cols-1"
    >
      <div className="grid min-w-0 gap-0.5">
        <a
          id={nameId}
          href={`/instances/${instance.id}`}
          className="justify-self-start text-body font-semibold text-ink underline decoration-rule decoration-1 underline-offset-[0.2em] hover:decoration-ink"
        >
          {instance.name}
        </a>
        <p className="mono truncate text-muted">
          {appName(instance.app)} · {instance.url}
        </p>
      </div>
      <div className="grid justify-items-end gap-1 narrow:justify-items-start">
        {live ? <LiveStatus live={live} now={now} className="justify-end narrow:justify-start" /> : null}
        <p role="group" aria-labelledby={testId} className="flex flex-wrap items-baseline gap-x-1.5 text-label text-muted">
          <span id={testId}>{copy.instances.lastTest}</span>{" "}
          <ResultMark result={instance.lastTest.result} className="text-meta font-normal text-muted" />
          {/* The separator wraps with the time, never dangling at a line's end. */}
          <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
            <span aria-hidden="true">·</span>
            <span className="sr-only">, </span>
            <time className="mono" dateTime={new Date(instance.lastTest.at * 1000).toISOString()}>
              {clock.format(instance.lastTest.at * 1000)}
            </time>
          </span>
        </p>
      </div>
    </li>
  );
}
