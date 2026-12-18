/**
 * The Pi-hole Widget in each state, each on its own Board row so no neighbour stretches it, for
 * the layout check (widget-layout.test.ts). Built and served like the CSP gallery.
 */
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "../../src/index.css";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import type { BoardWidget } from "@kankyo/core";
import { Board, PiholeActions, Widget } from "../../src/features/board";
import { piholeBoardWidget } from "../../src/features/board/testing/pihole-board-widget";
import { UiProviders } from "../../src/providers";

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const FOUR_MIN_AGO = NOW - 240_000;
/** The longest age the words can show: "59 min ago". */
const LONGEST = NOW - 59 * 60_000 - 30_000;

/** A Pi-hole Widget as the Board returns it, Actions off, 12 s old, with these readings and fields. */
const base = (readings: Parameters<typeof piholeBoardWidget>[0] = {}, over: Parameters<typeof piholeBoardWidget>[1] = {}) =>
  piholeBoardWidget(
    { queriesTotal: 22248, percentBlocked: 7.8, ...readings },
    { snapshotTakenAt: NOW - 12_000, ...over, instance: { name: "Basement Pi-hole", actionsEnabled: false, ...over.instance } },
  );

/** Each state's Widget, and whether it offers Pause and Resume. */
const states: [string, BoardWidget, { actions?: boolean }?][] = [
  ["ok", base()],
  ["down", base({}, { status: "down", snapshotTakenAt: FOUR_MIN_AGO })],
  ["invalid password", base({}, { status: "auth_error", snapshotTakenAt: FOUR_MIN_AGO })],
  ["checking", base({}, { status: "unknown", snapshotTakenAt: FOUR_MIN_AGO })],
  ["certificate changed", base({}, { status: "down", statusDetail: "certificate_changed", snapshotTakenAt: FOUR_MIN_AGO })],
  ["down, longest age", base({}, { status: "down", snapshotTakenAt: LONGEST })],
  ["invalid password, longest age", base({}, { status: "auth_error", snapshotTakenAt: LONGEST })],
  ["checking, longest age", base({}, { status: "unknown", snapshotTakenAt: LONGEST })],
  ["certificate changed, longest age", base({}, { status: "down", statusDetail: "certificate_changed", snapshotTakenAt: LONGEST })],
  [
    "placeholders",
    (() => {
      const w = base();
      return {
        ...w,
        dataPoints: [...w.dataPoints, { key: "upstream_latency", position: 3, placeholder: true as const }],
        actions: [...w.actions, { key: "flush_cache", position: 2, placeholder: true as const }],
      };
    })(),
  ],
  ["actions on", base({}, { instance: { actionsEnabled: true } }), { actions: true }],
  // 6:52 left now: 7:04 when read, 12 s ago.
  ["paused", base({ blocking: { value: "paused", remainingSeconds: 424 } }, { instance: { actionsEnabled: true } }), { actions: true }],
  ["disabled", base({ blocking: { value: "disabled" } })],
];

declare global {
  interface Window {
    /** Hands the ok Widget a Snapshot taken right now, as the next poll would. */
    newSnapshot?: () => void;
  }
}

function States() {
  const [okTakenAt, setOkTakenAt] = useState(NOW - 12_000);
  window.newSnapshot = () => setOkTakenAt(NOW);
  return (
    <Board
      statuses={states.map(([, w]) => w.status)}
      asOf={NOW}
      widgets={states.map(([title, w, options], i) => {
        const widget = { ...w, title, ...(title === "ok" ? { snapshotTakenAt: okTakenAt } : {}) };
        return {
          key: title,
          placement: { x: 0, y: i * 2, w: 4, h: 2 },
          node: (
            <Widget
              widget={widget}
              now={NOW}
              onRemove={() => undefined}
              actions={<PiholeActions widget={widget} {...(options?.actions ? { onPause: () => undefined, onResume: () => undefined } : {})} />}
            />
          ),
        };
      })}
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProviders>
      <States />
    </UiProviders>
  </StrictMode>,
);
void document.fonts.ready.then(() => document.body.setAttribute("data-ready", ""));
