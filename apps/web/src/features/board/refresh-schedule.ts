import type { BoardResponse } from "@kankyo/core";

/** How often the Board asks the server again when no Snapshot is about to be due. */
export const REFRESH_MS = 5000;
/** How often it asks while a due Snapshot hasn't arrived yet. */
const CATCH_UP_MS = 500;
/**
 * After a Snapshot is due, a little longer: the server polls 15 s after the last read ended, and
 * the Snapshot's time is rounded down to the second, so the next one never lands early.
 */
const DUE_MARGIN_MS = 250;
/** How long past due the Board keeps asking quickly before it goes back to its usual pace. */
const CATCH_UP_WINDOW_MS = 5000;

/**
 * Milliseconds until the Board should ask the server again. It aims for the moment the next
 * Snapshot of an ok Instance is due, so the age line starts afresh when it fills rather than up
 * to 5 s later. `serverNow` is the current time on the server's clock, in Unix milliseconds.
 */
export function nextRefreshIn(response: BoardResponse, serverNow: number): number {
  let wait = REFRESH_MS;
  for (const widget of response.widgets) {
    if (widget.status !== "ok" || widget.snapshotTakenAt === null) continue;
    const until = (widget.snapshotTakenAt + widget.pollSeconds) * 1000 + DUE_MARGIN_MS - serverNow;
    if (until > 0) wait = Math.min(wait, until);
    else if (-until < CATCH_UP_WINDOW_MS) wait = Math.min(wait, CATCH_UP_MS);
  }
  return wait;
}
