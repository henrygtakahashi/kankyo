import type { BoardResponse } from "@kankyo/core";

/** What the Widget's Pause and Resume send: Pause carries its minutes, Resume nothing. */
export type BoardAction = "pause_blocking" | "resume_blocking";
export type PendingAction = 5 | 15 | 30 | "resume";

/** The Board's Actions: how to run one, what is out, and what failed, per Instance id. */
export interface BoardActions {
  run: (instanceId: string, action: BoardAction, params: Record<string, unknown>) => void;
  pending: Record<string, PendingAction>;
  failures: Record<string, string>;
}
import type { BoardWidget } from "@kankyo/core";
import { Board } from "./board";
import { PiholeActions } from "./pihole-actions";
import type { Placeholder } from "./view";
import { Widget } from "./widget";

/**
 * The Board as the server describes it, drawn at the time `now` (ms, on the server's clock).
 * With `actions`, Widgets whose Instance has Actions switched on offer Pause and Resume.
 */
export function LiveBoard({
  response,
  now,
  onRemove,
  actions,
}: {
  response: BoardResponse;
  now: number;
  actions?: BoardActions;
  /** Removes a placeholder from a Widget. */
  onRemove?: (widgetId: string, entry: Placeholder["entry"], position: number) => void;
}) {
  return (
    <Board
      statuses={response.widgets.map((w) => w.status)}
      asOf={now}
      widgets={response.widgets.map((widget) => ({
        key: widget.id,
        placement: widget.placement,
        node: (
          <Widget
            widget={widget}
            now={now}
            {...(onRemove ? { onRemove: (p: Placeholder) => onRemove(widget.id, p.entry, p.position) } : {})}
            actions={appPart(widget, actions)}
          />
        ),
      }))}
    />
  );
}

/**
 * The part of a Widget that belongs to its App: an Action has no Display, so each App with
 * Actions draws its own row. Pi-hole's is the only one.
 */
function appPart(widget: BoardWidget, actions: BoardActions | undefined) {
  if (widget.instance.app !== "pihole") return null;
  const id = widget.instance.id;
  return (
    <PiholeActions
      widget={widget}
      {...(actions
        ? {
            onPause: (minutes: 5 | 15 | 30) => actions.run(id, "pause_blocking", { duration_minutes: minutes }),
            onResume: () => actions.run(id, "resume_blocking", {}),
            busy: actions.pending[id],
            failure: actions.failures[id],
          }
        : {})}
    />
  );
}
