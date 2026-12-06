import type { InstanceStatus, StatusesResponse } from "@kankyo/core";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { formatAge, formatAgeSpoken, formatClock, StatusMark } from "../board";
import { loadStatuses } from "./instances-api";

/** How often the Instance pages ask for fresh Statuses: the Board's pace. */
const REFRESH_MS = 5000;

/**
 * Every Instance's live Status, refreshed on the Board's pace, and the time measured against the
 * server's clock so ages agree with the Board. Statuses that never loaded stay undefined.
 */
export function useLiveStatuses(initial: StatusesResponse | "failed") {
  const [response, setResponse] = useState(initial === "failed" ? undefined : initial);
  const [offset, setOffset] = useState(() => (initial === "failed" ? 0 : initial.now - Date.now()));
  const [now, setNow] = useState(() => Date.now() + offset);

  useEffect(() => {
    const timer = setInterval(() => {
      void loadStatuses().then((next) => {
        if (next === "failed") return;
        setResponse(next);
        setOffset(next.now - Date.now());
      });
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(tick);
  }, [offset]);

  return { statuses: response?.statuses, now };
}

/**
 * An Instance's live Status as on the Board: the Status mark, then how old its data is ("updated
 * 12 s ago" when ok, "last data 4 min ago" otherwise). Screen readers get the age in full words;
 * the exact time is the age's title.
 */
export function LiveStatus({ live, now, className }: { live: InstanceStatus; now: number; className?: string }) {
  const takenAt = live.snapshotTakenAt === null ? undefined : live.snapshotTakenAt * 1000;
  const age = takenAt === undefined ? undefined : (now - takenAt) / 1000;
  return (
    <div role="group" aria-label="Status" className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <StatusMark status={live.status} />
      <span className="mono whitespace-nowrap text-muted" title={takenAt === undefined ? undefined : formatClock(takenAt)}>
        <span className="sr-only">, </span>
        {age === undefined ? (
          "no data yet"
        ) : (
          <>
            {live.status === "ok" ? "updated " : "last data "}
            <span aria-hidden="true">{formatAge(age)}</span>
            <span className="sr-only">{formatAgeSpoken(age)}</span>
          </>
        )}
      </span>
    </div>
  );
}
