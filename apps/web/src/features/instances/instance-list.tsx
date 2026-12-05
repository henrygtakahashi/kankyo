import type { InstanceView } from "@kankyo/core";
import { appName } from "@kankyo/core";
import { copy } from "../../lib/copy";
import { ResultMark } from "./outcome";

const clock = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });

/**
 * Every Instance, one per row over hairlines: its name (a link to its page), App and URL, and its
 * last test as a glyph, a word and a time. Empty, it says how to start.
 */
export function InstanceList({ instances }: { instances: InstanceView[] }) {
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
        <li
          key={instance.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 border-b border-rule py-3 narrow:grid-cols-1"
        >
          <div className="grid min-w-0 gap-0.5">
            <a
              href={`/instances/${instance.id}`}
              className="justify-self-start text-body font-semibold text-ink underline decoration-rule decoration-1 underline-offset-[0.2em] hover:decoration-ink"
            >
              {instance.name}
            </a>
            <p className="mono truncate text-muted">
              {appName(instance.app)} · {instance.url}
            </p>
          </div>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <ResultMark result={instance.lastTest.result} />
            <time className="mono text-muted" dateTime={new Date(instance.lastTest.at * 1000).toISOString()}>
              {clock.format(instance.lastTest.at * 1000)}
            </time>
          </p>
        </li>
      ))}
    </ul>
  );
}
