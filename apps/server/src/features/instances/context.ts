import type { AppContext } from "../../shared/context.js";

/** AppContext plus what Instances need. The server factory builds one object with all of it. */
export interface InstancesContext extends AppContext {
  /** The master key from /keys that seals every Credential (ADR-0007). */
  masterKey: Buffer;
  /** How long a call to an Instance may take before it counts as unreachable. */
  outboundTimeoutMs: number;
}
