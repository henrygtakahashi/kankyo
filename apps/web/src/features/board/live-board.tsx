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
import { Board } from "./board";
import { PiholeWidget } from "./pihole-widget";
import { widgetView, type Placeholder } from "./view";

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
          <PiholeWidget
            view={widgetView(widget, now)}
            now={now}
            {...(onRemove ? { onRemove: (p: Placeholder) => onRemove(widget.id, p.entry, p.position) } : {})}
            {...(actions
              ? {
                  onPause: (minutes: 5 | 15 | 30) => actions.run(widget.instance.id, "pause_blocking", { duration_minutes: minutes }),
                  onResume: () => actions.run(widget.instance.id, "resume_blocking", {}),
                  busy: actions.pending[widget.instance.id],
                  failure: actions.failures[widget.instance.id],
                }
              : {})}
          />
        ),
      }))}
    />
  );
}
