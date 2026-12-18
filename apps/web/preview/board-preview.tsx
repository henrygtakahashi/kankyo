/**
 * Design preview of the Board, for review before the real screens are built. Synthetic data from
 * docs/references/kankyo-schema.sql; nothing here talks to a server. Not part of the shipped app.
 */
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "../src/index.css";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ShellBar } from "../src/components/shell-bar";
import { Board, PiholeActions, Widget } from "../src/features/board";
import { piholeBoardWidget } from "../src/features/board/testing/pihole-board-widget";
import { UiProviders } from "../src/providers";
import type { Status } from "../src/features/board";
import type { StatusValue } from "@kankyo/core";
import { SampleWidget, type SampleWidgetView } from "./sample-widget";

type Scenario = "ok" | "paused" | "down" | "auth_error" | "checking" | "empty" | "many";
type Theme = "system" | "light" | "dark";

const SCENARIOS: { id: Scenario; label: string }[] = [
  { id: "ok", label: "ok" },
  { id: "paused", label: "paused" },
  { id: "down", label: "down" },
  { id: "auth_error", label: "invalid password" },
  { id: "checking", label: "checking…" },
  { id: "empty", label: "empty Board" },
  { id: "many", label: "many Widgets" },
];

const POLL_SECONDS = 15;

/** A Snapshot polled every `pollSeconds`, offset so the Widgets don't tick in step. */
const fresh = (now: number, pollSeconds: number, offsetMs: number) => now - ((now + offsetMs) % (pollSeconds * 1000));

/** Synthetic Widgets for Apps after slice 1, with their placements on the 12-column grid. */
function sampleWidgets(now: number): { key: string; placement: { x: number; y: number; w: number; h: number }; view: SampleWidgetView }[] {
  return [
    {
      key: "sync",
      placement: { x: 4, y: 0, w: 5, h: 1 },
      view: {
        title: "Sync",
        instanceName: "Syncthing",
        status: "ok",
        takenAt: fresh(now, 30, 7_000),
        pollSeconds: 30,
        readings: [
          { label: "Folders up to date", value: "3", unit: "/3" },
          { label: "Devices connected", value: "2", unit: "/3" },
        ],
      },
    },
    {
      key: "host",
      placement: { x: 9, y: 0, w: 3, h: 1 },
      view: {
        title: "Host",
        instanceName: "Glances",
        status: "ok",
        takenAt: fresh(now, 15, 3_000),
        pollSeconds: 15,
        readings: [
          { label: "CPU", value: "14", unit: "%" },
          { label: "Memory", value: "61", unit: "%" },
        ],
      },
    },
    {
      key: "containers",
      placement: { x: 4, y: 1, w: 8, h: 1 },
      view: {
        title: "Containers",
        instanceName: "Docker",
        status: "ok",
        takenAt: fresh(now, 30, 19_000),
        pollSeconds: 30,
        list: [
          { name: "pihole", state: "running", detail: "up 12 d" },
          { name: "syncthing", state: "running", detail: "up 12 d" },
          { name: "navidrome", state: "exited", detail: "exit 137 · 9 min" },
          { name: "caddy", state: "running", detail: "up 3 d" },
        ],
      },
    },
    {
      key: "music",
      placement: { x: 0, y: 2, w: 6, h: 1 },
      view: {
        title: "Music",
        instanceName: "Navidrome",
        status: "down",
        takenAt: now - 9 * 60_000,
        pollSeconds: 60,
        readings: [
          { label: "Albums", value: "1,284" },
          { label: "Tracks", value: "15,902" },
        ],
      },
    },
  ];
}

function scenarioState(s: Scenario, now: number) {
  const status: Status = s === "down" ? "down" : s === "auth_error" ? "auth_error" : s === "checking" ? "unknown" : "ok";
  const takenAt = s === "down" ? now - 4 * 60_000 : s === "auth_error" ? now - 27 * 60_000 : s === "checking" ? now - 6 * 60_000 : now - 12_000;
  const pausedUntil = s === "paused" ? now + 412_000 : undefined;
  return { status, takenAt, pausedUntil };
}

// ?theme=dark&widget=down&actions=off pre-selects the controls (handy for screenshots).
const params = new URLSearchParams(window.location.search);
const initialTheme = (["system", "light", "dark"].includes(params.get("theme") ?? "") ? params.get("theme") : "system") as Theme;
const initialScenario = (SCENARIOS.some((s) => s.id === params.get("widget")) ? params.get("widget") : "ok") as Scenario;

function Preview() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [scenario, setScenario] = useState<Scenario>(initialScenario);
  const [actionsEnabled, setActionsEnabled] = useState(params.get("actions") !== "off");
  const [now, setNow] = useState(() => Date.now());
  const [state, setState] = useState(() => ({ ...scenarioState(initialScenario, Date.now()), queries: 48213, blocked: 12.4 }));

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Simulated poll: while ok, a fresh Snapshot lands every 15 s.
  useEffect(() => {
    if (state.status !== "ok") return;
    if (now - state.takenAt < POLL_SECONDS * 1000) return;
    setState((s) => ({ ...s, takenAt: now, queries: s.queries + 3 + Math.floor(Math.random() * 40) }));
  }, [now, state.status, state.takenAt]);

  const pick = (s: Scenario) => {
    setScenario(s);
    setState((prev) => ({ ...prev, ...scenarioState(s, Date.now()) }));
  };

  // Time left as Pi-hole would report it when read; the Widget counts it down from there.
  const blocking: StatusValue =
    state.pausedUntil !== undefined && state.pausedUntil > now
      ? { value: "paused", remainingSeconds: (state.pausedUntil - state.takenAt) / 1000 }
      : { value: "enabled" };

  const samples = sampleWidgets(now);

  const widget = piholeBoardWidget(
    { blocking, queriesTotal: state.queries, percentBlocked: state.blocked },
    { status: state.status, pollSeconds: POLL_SECONDS, snapshotTakenAt: state.takenAt, instance: { actionsEnabled } },
  );

  return (
    <>
      <div
        className="flex flex-wrap items-center gap-x-5 gap-y-2 bg-ink px-6 py-2 font-sans text-[0.75rem] leading-[1.4] font-medium text-ground"
        role="region"
        aria-label="Preview controls"
      >
        <strong>Design preview · synthetic data</strong>
        <Segmented label="Theme" value={theme} options={["system", "light", "dark"]} onChange={setTheme} />
        <Segmented
          label="Widget"
          value={scenario}
          options={SCENARIOS.map((s) => s.id)}
          labels={Object.fromEntries(SCENARIOS.map((s) => [s.id, s.label]))}
          onChange={pick}
        />
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-sm px-[0.45rem] py-[0.15rem]">
          <input type="checkbox" className="m-[3px_3px_3px_4px]" checked={actionsEnabled} onChange={(e) => setActionsEnabled(e.target.checked)} /> Actions on
        </label>
      </div>
      <ShellBar username="owner" current="board" onLogout={() => undefined} />
      <Board
        asOf={now}
        statuses={scenario === "empty" ? [] : scenario === "many" ? [state.status, ...samples.map((w) => w.view.status)] : [state.status]}
        widgets={
          scenario === "empty"
            ? []
            : [
                ...(scenario === "many"
                  ? samples.map((w) => ({ key: w.key, placement: w.placement, node: <SampleWidget view={w.view} now={now} /> }))
                  : []),
                {
                  key: "dns",
                  placement: { x: 0, y: 0, w: 4, h: 2 },
                  node: (
                    <Widget
                      widget={widget}
                      now={now}
                      actions={
                        <PiholeActions
                          widget={widget}
                          onPause={(m) => setState((s) => ({ ...s, pausedUntil: Date.now() + m * 60_000, takenAt: Date.now() }))}
                          onResume={() => setState((s) => ({ ...s, pausedUntil: undefined, takenAt: Date.now() }))}
                        />
                      }
                    />
                  ),
                },
              ]
        }
      />
    </>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: T;
  options: T[];
  labels?: Record<string, string>;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="m-0 flex items-center gap-1 border-0 p-0">
      <legend className="float-left mr-[0.4rem] px-[2px] opacity-70">{label}</legend>
      {options.map((o) => (
        <label
          key={o}
          className="inline-flex cursor-pointer items-center gap-1 rounded-sm px-[0.45rem] py-[0.15rem] has-checked:bg-preview-chosen has-focus-visible:outline-2 has-focus-visible:outline-brass"
        >
          <input type="radio" name={label} checked={value === o} onChange={() => onChange(o)} className="absolute opacity-0" />
          {labels?.[o] ?? o}
        </label>
      ))}
    </fieldset>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProviders>
      <Preview />
    </UiProviders>
  </StrictMode>,
);
