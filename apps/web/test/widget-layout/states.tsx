/**
 * The Pi-hole Widget in each state, each on its own Board row so no neighbour stretches it, for
 * the layout check (widget-layout.test.ts). Built and served like the CSP gallery.
 */
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "../../src/index.css";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Board, PiholeWidget, type PiholeWidgetView } from "../../src/features/board";
import { UiProviders } from "../../src/providers";

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const FOUR_MIN_AGO = NOW - 240_000;
/** The longest age the words can show: "59 min ago". */
const LONGEST = NOW - 59 * 60_000 - 30_000;

const base: PiholeWidgetView = {
  title: "DNS",
  instanceName: "Basement Pi-hole",
  instanceHref: "/instances/i1",
  app: "Pi-hole",
  status: "ok",
  statusDetail: null,
  pollSeconds: 15,
  takenAt: NOW - 12_000,
  snapshot: { queriesTotal: 22248, percentBlocked: 7.8, blocking: { state: "enabled" } },
  actionsEnabled: false,
  placeholders: [],
};

/** Each state's view, and whether its Widget offers Pause and Resume. */
const states: [string, Partial<PiholeWidgetView>, { actions?: boolean }?][] = [
  ["ok", {}],
  ["down", { status: "down", takenAt: FOUR_MIN_AGO }],
  ["invalid password", { status: "auth_error", takenAt: FOUR_MIN_AGO }],
  ["checking", { status: "unknown", takenAt: FOUR_MIN_AGO }],
  ["certificate changed", { status: "down", statusDetail: "certificate_changed", takenAt: FOUR_MIN_AGO }],
  ["down, longest age", { status: "down", takenAt: LONGEST }],
  ["invalid password, longest age", { status: "auth_error", takenAt: LONGEST }],
  ["checking, longest age", { status: "unknown", takenAt: LONGEST }],
  ["certificate changed, longest age", { status: "down", statusDetail: "certificate_changed", takenAt: LONGEST }],
  [
    "placeholders",
    {
      placeholders: [
        { entry: "data_point", key: "upstream_latency", position: 3 },
        { entry: "action", key: "flush_cache", position: 2 },
      ],
    },
  ],
  ["actions on", { actionsEnabled: true }, { actions: true }],
  [
    "paused",
    { actionsEnabled: true, snapshot: { queriesTotal: 22248, percentBlocked: 7.8, blocking: { state: "paused", remainingSeconds: 412 } } },
    { actions: true },
  ],
  ["disabled", { snapshot: { queriesTotal: 22248, percentBlocked: 7.8, blocking: { state: "disabled" } } }],
];

declare global {
  interface Window {
    /** Hands the ok Widget a Snapshot taken right now, as the next poll would. */
    newSnapshot?: () => void;
  }
}

function States() {
  const [okTakenAt, setOkTakenAt] = useState(base.takenAt);
  window.newSnapshot = () => setOkTakenAt(NOW);
  return (
    <Board
      statuses={states.map(([, v]) => v.status ?? "ok")}
      asOf={NOW}
      widgets={states.map(([title, v, options], i) => ({
        key: title,
        placement: { x: 0, y: i * 2, w: 4, h: 2 },
        node: (
          <PiholeWidget
            view={{ ...base, ...(title === "ok" ? { takenAt: okTakenAt } : {}), ...v, title }}
            now={NOW}
            onRemove={() => undefined}
            {...(options?.actions ? { onPause: () => undefined, onResume: () => undefined } : {})}
          />
        ),
      }))}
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
