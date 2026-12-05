import type { BoardResponse } from "@kankyo/core";
import { Board } from "./board";
import { PiholeWidget } from "./pihole-widget";
import { widgetView, type Placeholder } from "./view";

/**
 * The Board as the server describes it, drawn at the time `now` (ms, on the server's clock).
 * Widgets show no Actions yet: Pause and Resume arrive with their audit trail (ticket 10).
 */
export function LiveBoard({
  response,
  now,
  onRemove,
}: {
  response: BoardResponse;
  now: number;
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
          />
        ),
      }))}
    />
  );
}
