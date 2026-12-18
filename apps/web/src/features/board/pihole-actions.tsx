import type { BoardWidget } from "@kankyo/core";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusGlyph } from "../../components/status-glyph";
import { instanceHrefOf, valueOf, type Status } from "./view";

const ACTION_BLOCKED_REASON: Record<Exclude<Status, "ok">, string> = {
  down: "Actions are unavailable while the Instance is down.",
  auth_error: "Actions are unavailable until the password is replaced.",
  unknown: "Actions wait for the check to finish.",
};

export interface PiholeActionsProps {
  widget: BoardWidget;
  /** The Action that is out: its button shows busy and none can be pressed until it answers. */
  busy?: 5 | 15 | 30 | "resume" | undefined;
  /** Why the last Action failed, in words; cleared by the next one that works. */
  failure?: string | undefined;
  /** Without both handlers the row shows no Actions. */
  onPause?: ((minutes: 5 | 15 | 30) => void) | undefined;
  onResume?: (() => void) | undefined;
}

/**
 * Pi-hole's part of its Widget, the only part that belongs to one App: an Action has no Display.
 * With Actions on, Pause for 5, 15 or 30 minutes, and Resume while blocking is paused or disabled;
 * with them off, one line saying so, with the way to the switch.
 */
export function PiholeActions({ widget, busy, failure, onPause, onResume }: PiholeActionsProps) {
  const { status } = widget;
  const { name: instanceName, actionsEnabled } = widget.instance;
  const blockedReason = status === "ok" ? undefined : ACTION_BLOCKED_REASON[status];
  // Ids from React, not the title: two Widgets may share a title ("DNS" for every Pi-hole).
  const reasonId = useId();
  const blocking = valueOf(widget, "blocking_status");
  const state = blocking !== null && typeof blocking === "object" && "value" in blocking ? blocking.value : undefined;
  const paused = state === "paused" || state === "disabled";
  // Buttons that can't be pressed stay focusable while an Action is out or focus is in the row,
  // so the pressed one keeps keyboard focus even when the Instance comes back checking…; once
  // focus leaves the row, blocked buttons drop out of the Tab order again.
  const [rowFocused, setRowFocused] = useState(false);
  const holdFocus = busy !== undefined || rowFocused;
  const firstPause = useRef<HTMLButtonElement>(null);
  const resumeFocused = useRef(false);
  // Resume leaves when blocking resumes; if it held focus, focus goes to the first Pause button
  // instead of falling back to the page.
  useLayoutEffect(() => {
    if (!paused && resumeFocused.current) {
      resumeFocused.current = false;
      firstPause.current?.focus();
    }
  }, [paused]);

  if (!actionsEnabled) {
    // Where the Action row would be: why there is none, and the way to the switch.
    return (
      <p className="border-t border-rule pt-3 text-label text-muted">
        Actions are off.{" "}
        <a
          href={`${instanceHrefOf(widget)}#actions`}
          aria-label={`Allow Actions for ${instanceName}`}
          className="font-medium text-ink underline decoration-rule decoration-1 underline-offset-[0.2em] hover:decoration-ink"
        >
          Allow Actions
        </a>
      </p>
    );
  }
  if (!onPause || !onResume) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-rule pt-3 narrow:not-has-[>p]:flex-nowrap narrow:not-has-[>p]:gap-2"
      onFocus={() => setRowFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setRowFocused(false);
      }}
    >
      <div className="flex items-center gap-1" role="group" aria-label="Pause blocking for">
        <span className="mr-1 text-label font-[550] narrow:hidden" aria-hidden="true">
          Pause
        </span>
        {([5, 15, 30] as const).map((m, i) => (
          <Button
            key={m}
            ref={i === 0 ? firstPause : undefined}
            type="button"
            variant="action"
            disabled={!!blockedReason || busy !== undefined}
            focusableWhenDisabled={holdFocus}
            aria-busy={busy === m || undefined}
            aria-describedby={blockedReason ? reasonId : undefined}
            onClick={() => onPause(m)}
          >
            {m} min
          </Button>
        ))}
      </div>
      {/* Resume's slot is always there, at the row's end, so showing Resume moves nothing. */}
      <div
        className={cn(
          "invisible ml-auto opacity-0 [transition:opacity_150ms_var(--ease-out),visibility_0s_linear_150ms]",
          "data-visible:visible data-visible:opacity-100 data-visible:[transition:opacity_150ms_var(--ease-out),visibility_0s]",
          "motion-reduce:transition-none motion-reduce:data-visible:transition-none",
        )}
        data-visible={paused || undefined}
        inert={!paused}
        onFocus={() => (resumeFocused.current = true)}
        onBlur={() => (resumeFocused.current = false)}
      >
        <Button
          type="button"
          variant="resume"
          disabled={!!blockedReason || busy !== undefined}
          focusableWhenDisabled={holdFocus}
          aria-busy={busy === "resume" || undefined}
          aria-describedby={blockedReason ? reasonId : undefined}
          onClick={onResume}
        >
          Resume
        </Button>
      </div>
      {/* Always there, so a failure is announced when its words arrive. */}
      <p role="status" className="flex basis-full items-baseline gap-[0.45em] text-label text-danger empty:hidden">
        {failure ? (
          <>
            <StatusGlyph shape="triangle" />
            {failure}
          </>
        ) : null}
      </p>
      {blockedReason ? (
        <p id={reasonId} className="basis-full text-label text-muted">
          {blockedReason}
        </p>
      ) : null}
    </div>
  );
}
