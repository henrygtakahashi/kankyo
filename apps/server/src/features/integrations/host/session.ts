import { outbound } from "../../../shared/http/outbound.js";
import { OutboundError } from "../../../shared/http/outbound.js";
import type { ActionOutcome, IntegrationSession, ReadResult, SessionTarget } from "../session.js";
import { basicAuth, hasNodeSeries } from "./metrics.js";

/**
 * Reads one Host Instance: node_exporter's /metrics with basic auth as `kankyo`. Nothing to log in
 * to or out of: every read carries the Credential. Turning the page into the 7 Data points is
 * slice 2, ticket 04; until then a good read is ok with no values, so the Widget draws dashes.
 */
export class HostSession implements IntegrationSession {
  async read(target: SessionTarget): Promise<ReadResult> {
    try {
      const res = await outbound({
        url: new URL("/metrics", target.url),
        method: "GET",
        headers: { authorization: basicAuth(target.password()) },
        pin: target.pin,
        timeoutMs: target.timeoutMs,
      });
      if (res.status === 401) return { status: "auth_error" };
      if (res.status !== 200 || !hasNodeSeries(res.text)) return { status: "down" };
      return { status: "ok", values: {} };
    } catch (error) {
      if (error instanceof OutboundError && error.kind === "pin_mismatch") return { status: "down", detail: "certificate_changed" };
      if (error instanceof OutboundError) return { status: "down" };
      throw error;
    }
  }

  /** Host declares no Actions, so the Actions routes never get here. */
  run(): Promise<ActionOutcome> {
    return Promise.reject(new Error("Host has no Actions"));
  }

  async logout(): Promise<void> {}
}
