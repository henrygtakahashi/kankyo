import type { AppKey, IntegrationDeclaration } from "@kankyo/core";
import type { AppContext } from "../../shared/context.js";

/** AppContext plus what Instances need. The server factory builds one object with all of it. */
export interface InstancesContext extends AppContext {
  /** The master key from /keys that seals every Credential (ADR-0007). */
  masterKey: Buffer;
  /** How long a call to an Instance may take before it counts as unreachable. */
  outboundTimeoutMs: number;
  /** The Capability declaration of each App's Integration (ADR-0011); injected so tests can run an older one. */
  integrationFor: (app: AppKey) => IntegrationDeclaration;
  /** Told when an Instance is saved, changed or deleted; the server factory wires the Board and the poller to it. */
  instanceEvents: InstanceEvents;
}

export interface InstanceEvents {
  saved: (instanceId: string) => void;
  /** Its Credential or pinned certificate changed: read it again now. */
  changed: (instanceId: string) => void;
  deleted: (instanceId: string) => void;
}
