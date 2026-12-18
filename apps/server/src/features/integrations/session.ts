import type { ActionError, DataPointValues } from "@kankyo/core";

/** Where one Instance is and how to sign in to it, read fresh for every call. */
export interface SessionTarget {
  url: string;
  /** The decrypted Credential; asked for only when it is needed. */
  password: () => string;
  pin: string | null;
  timeoutMs: number;
}

/** What one read found. `down` covers no answer, a timeout and a pinned certificate that changed. */
export type ReadResult =
  | { status: "ok"; values: DataPointValues }
  | { status: "down"; detail?: "certificate_changed" }
  | { status: "auth_error" };

/** How one Action went. The error is a fixed code: never the App's own words. */
export type ActionOutcome = { result: "ok" } | { result: "error"; error: ActionError };

/** One live session with one Instance, kept between reads. */
export interface IntegrationSession {
  read(target: SessionTarget): Promise<ReadResult>;
  run(target: SessionTarget, action: string, params: Record<string, unknown>): Promise<ActionOutcome>;
  /** Ends the session on the Instance, if there is one. Never throws. */
  logout(): Promise<void>;
}
