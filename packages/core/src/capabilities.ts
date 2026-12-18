import "./zod-config.js";
import { z } from "zod";
import type { AppKey } from "./instances.js";

/**
 * Capabilities are declared here, in code, never stored (ADR-0011). Each Integration declares
 * its Data points with their value kind, its Actions with their Risk level and parameter
 * schema, and the Default Widget a new Instance gets. Widgets store only the keys.
 */

/**
 * What kind of value a Data point holds; it decides which Displays can show it. A `temperature`
 * is in whole °C; a `throughput` is in bytes per second (drawn in bits per second).
 */
export type ValueKind = "count" | "percent" | "duration" | "temperature" | "throughput" | "status" | "list";

/** How a Widget shows a Data point. */
export type Display = "number" | "status_badge" | "list";

export const DISPLAYS_FOR_KIND: Record<ValueKind, readonly Display[]> = {
  count: ["number"],
  percent: ["number"],
  duration: ["number"],
  temperature: ["number"],
  throughput: ["number"],
  status: ["status_badge"],
  list: ["list"],
};

/** How careful the owner must be before an Action runs (GLOSSARY). */
export type RiskLevel = "safe" | "confirm" | "dangerous";

export interface DataPointDeclaration {
  key: string;
  label: string;
  kind: ValueKind;
  /** Shown after the number, such as "%". */
  unit?: string;
  /** For a status: every value the Integration can report, "unknown" included. */
  statusValues?: readonly string[];
}

export interface ActionDeclaration {
  key: string;
  label: string;
  risk: RiskLevel;
  /** Validates the Action's parameters before it runs. */
  parameters: z.ZodType;
}

export interface IntegrationDeclaration {
  app: AppKey;
  name: string;
  /** The Credential field's label in the forms, such as "App password". Default "Password". */
  credentialLabel?: string;
  /** The name a new Instance gets when the owner leaves it empty; without one, a name is required. */
  defaultInstanceName?: string;
  /** How often the poller reads its Data points. */
  pollSeconds: number;
  dataPoints: readonly DataPointDeclaration[];
  actions: readonly ActionDeclaration[];
  /** What a new Instance gets on the Board: Data points with their Display, Actions, and a size. */
  defaultWidget: {
    title: string;
    w: number;
    h: number;
    dataPoints: readonly { key: string; display: Display }[];
    actions: readonly string[];
  };
}

/** A status Data point's value; a pause carries how long it had left when it was read. */
export interface StatusValue {
  value: string;
  remainingSeconds?: number;
}

/** One row of a list, such as a disk: what it is and its reading (for a disk, the used percent). */
export interface ListRow {
  label: string;
  value: number;
}

/** A Data point's value as a Snapshot stores it and the Board returns it. */
export type DataPointValue = number | StatusValue | readonly ListRow[];

/** Values read in one poll, keyed by Data point. */
export type DataPointValues = Record<string, DataPointValue>;

export const PIHOLE: IntegrationDeclaration = {
  app: "pihole",
  name: "Pi-hole",
  credentialLabel: "App password",
  defaultInstanceName: "Pi-hole",
  pollSeconds: 15,
  dataPoints: [
    {
      key: "blocking_status",
      label: "Blocking",
      kind: "status",
      statusValues: ["enabled", "disabled", "paused", "unknown"],
    },
    // Both over Pi-hole's own 24-hour window.
    { key: "queries_total", label: "Total queries, 24 h", kind: "count" },
    { key: "percent_blocked", label: "Blocked, 24 h", kind: "percent", unit: "%" },
  ],
  actions: [
    {
      key: "pause_blocking",
      label: "Pause blocking",
      risk: "safe",
      parameters: z.object({ duration_minutes: z.union([z.literal(5), z.literal(15), z.literal(30)]) }),
    },
    { key: "resume_blocking", label: "Resume blocking", risk: "safe", parameters: z.object({}) },
  ],
  defaultWidget: {
    title: "DNS",
    w: 4,
    h: 2,
    dataPoints: [
      { key: "blocking_status", display: "status_badge" },
      { key: "queries_total", display: "number" },
      { key: "percent_blocked", display: "number" },
    ],
    actions: ["pause_blocking", "resume_blocking"],
  },
};

/**
 * Host: the homelab machine itself, read from Prometheus node_exporter on it (ADR-0016). Read-only:
 * no Actions. No default name: the owner names the machine, so its Widget never reads "Host, Host".
 */
export const HOST: IntegrationDeclaration = {
  app: "host",
  name: "Host",
  credentialLabel: "Password",
  pollSeconds: 15,
  dataPoints: [
    // CPU and network are averages over the last poll interval, from two readings.
    { key: "cpu_busy", label: "CPU", kind: "percent", unit: "%" },
    { key: "memory_used", label: "Memory", kind: "percent", unit: "%" },
    // One row per real filesystem: its mount point and how full it is.
    { key: "disks", label: "Disks", kind: "list", unit: "%" },
    // The CPU package's, never another sensor.
    { key: "temperature", label: "Temperature", kind: "temperature", unit: "°C" },
    { key: "network_in", label: "Network in", kind: "throughput" },
    { key: "network_out", label: "Network out", kind: "throughput" },
    { key: "uptime", label: "Uptime", kind: "duration" },
  ],
  actions: [],
  defaultWidget: {
    title: "Host",
    // Provisional: the Host Widget's size and arrangement are designed in slice 2, ticket 04.
    w: 4,
    h: 2,
    dataPoints: [
      { key: "cpu_busy", display: "number" },
      { key: "memory_used", display: "number" },
      { key: "disks", display: "list" },
      { key: "temperature", display: "number" },
      { key: "network_in", display: "number" },
      { key: "network_out", display: "number" },
      { key: "uptime", display: "number" },
    ],
    actions: [],
  },
};

const INTEGRATIONS: Record<AppKey, IntegrationDeclaration> = { pihole: PIHOLE, host: HOST };

/** The Credential field's label for an App: "App password" for Pi-hole, "Password" for Host. */
export const credentialLabelFor = (app: AppKey): string => INTEGRATIONS[app].credentialLabel ?? "Password";

/** The declaration of the Integration for an App. */
export const integrationFor = (app: AppKey): IntegrationDeclaration => INTEGRATIONS[app];
