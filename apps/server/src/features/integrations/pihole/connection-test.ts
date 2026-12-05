import type { ConnectionOutcome } from "@kankyo/core";
import { z } from "zod";
import { OutboundError, outbound } from "../../../shared/http/outbound.js";

/** Where and how to reach one Pi-hole for a connection test. */
export interface ConnectionTarget {
  url: string;
  password: string;
  /** The pinned certificate fingerprint, if any (ADR-0009). */
  pin: string | null;
  /** The pin was stored earlier, rather than just chosen by the owner for this attempt. */
  pinIsStored: boolean;
  timeoutMs: number;
}

const authResponseSchema = z.object({
  session: z.object({ valid: z.boolean(), sid: z.string().nullable() }),
});

/**
 * Logs in to Pi-hole's v6 API with the app password, then logs out again at once, since Pi-hole
 * has few sessions to give. The password goes only into the login request's body.
 */
export async function testPiholeConnection(target: ConnectionTarget): Promise<ConnectionOutcome> {
  const call = (method: string, headers: Record<string, string>, body?: string) =>
    outbound({
      url: new URL("/api/auth", target.url),
      method,
      headers,
      ...(body === undefined ? {} : { body }),
      pin: target.pin,
      timeoutMs: target.timeoutMs,
    });
  try {
    const login = await call("POST", { "content-type": "application/json" }, JSON.stringify({ password: target.password }));
    if (login.status === 401) return { outcome: "credential_rejected" };
    const parsed = login.status === 200 ? authResponseSchema.safeParse(safeJson(login.text)) : undefined;
    // Anything but Pi-hole's answer means no Pi-hole is reachable at this URL.
    if (!parsed?.success) return { outcome: "unreachable" };
    const { valid, sid } = parsed.data.session;
    if (!valid || sid === null) return { outcome: "credential_rejected" };
    await call("DELETE", { "x-ftl-sid": sid }).catch(() => undefined);
    return { outcome: "ok" };
  } catch (error) {
    if (!(error instanceof OutboundError) || error.kind === "unreachable") return { outcome: "unreachable" };
    const fingerprint = error.fingerprint ?? "";
    // A stored pin that no longer matches is a changed certificate; a pin the owner just chose
    // that doesn't match means the certificate changed since they saw it: show the new one.
    if (error.kind === "pin_mismatch" && target.pinIsStored) return { outcome: "certificate_changed", fingerprint };
    return { outcome: "untrusted_certificate", fingerprint };
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
