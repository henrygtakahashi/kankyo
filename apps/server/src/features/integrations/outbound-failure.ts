import type { ConnectionOutcome } from "@kankyo/core";
import { OutboundError } from "../../shared/http/outbound.js";

/**
 * A connection test's outcome when the call got no answer, the same for every App: no answer is
 * unreachable; a refused certificate is either untrusted (the owner may pin it) or changed.
 */
export function outboundFailure(error: unknown, pinIsStored: boolean): ConnectionOutcome {
  if (!(error instanceof OutboundError) || error.kind === "unreachable") return { outcome: "unreachable" };
  const fingerprint = error.fingerprint ?? "";
  // A stored pin that no longer matches is a changed certificate; a pin the owner just chose
  // that doesn't match means the certificate changed since they saw it: show the new one.
  if (error.kind === "pin_mismatch" && pinIsStored) return { outcome: "certificate_changed", fingerprint };
  return { outcome: "untrusted_certificate", fingerprint };
}
