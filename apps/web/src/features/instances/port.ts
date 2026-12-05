import type { AppKey, ConnectionOutcome, InstanceView } from "@kankyo/core";

/**
 * The calls the Instance screens make, as plain functions: the pages wire them to the typed API
 * client, and the component tests pass their own. "failed" means Kankyō itself couldn't answer.
 */
export interface Draft {
  app: AppKey;
  url: string;
  password: string;
  /** The certificate fingerprint the owner chose to trust. */
  trustFingerprint?: string;
}

/** A save either went through or was refused with the test's outcome. */
export type SaveResult = { saved: InstanceView } | { refused: Exclude<ConnectionOutcome, { outcome: "ok" }> } | "failed";

/** A test of a saved Instance, and the Instance as it is after it. */
export type TestResult = { outcome: ConnectionOutcome; instance: InstanceView } | { refused: ConnectionOutcome } | "failed";

export interface AddInstancePort {
  test: (draft: Draft) => Promise<ConnectionOutcome | "failed">;
  create: (draft: Draft & { name: string; saveAnyway: boolean }) => Promise<SaveResult>;
}

export interface InstancePort {
  retest: () => Promise<TestResult>;
  replaceCredential: (password: string, saveAnyway: boolean) => Promise<SaveResult>;
  trustCertificate: (fingerprint: string) => Promise<TestResult>;
  update: (patch: { name?: string; actionsEnabled?: boolean }) => Promise<InstanceView | "failed">;
  remove: () => Promise<boolean>;
}
