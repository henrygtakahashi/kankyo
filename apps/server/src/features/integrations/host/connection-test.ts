import type { ConnectionOutcome } from "@kankyo/core";
import { outbound, type OutboundResponse } from "../../../shared/http/outbound.js";
import type { ConnectionTarget } from "../pihole/connection-test.js";
import { outboundFailure } from "../outbound-failure.js";
import { basicAuth, hasNodeSeries } from "./metrics.js";

/**
 * Tests a Host Instance: two requests to node_exporter's /metrics (ADR-0016). The first carries
 * no Credential, and must be refused: metrics served to anyone mean the web config isn't loaded,
 * and the second layer of protection is missing. The second carries the password as `kankyo`.
 */
export async function testHostConnection(target: ConnectionTarget): Promise<ConnectionOutcome> {
  const get = (headers: Record<string, string>) =>
    outbound({ url: new URL("/metrics", target.url), method: "GET", headers, pin: target.pin, timeoutMs: target.timeoutMs });
  try {
    const anonymous = await get({});
    if (anonymous.status !== 401) return isNodeExporter(anonymous) ? { outcome: "no_authentication" } : { outcome: "unexpected_response" };
    const signedIn = await get({ authorization: basicAuth(target.password) });
    if (signedIn.status === 401) return { outcome: "credential_rejected" };
    return isNodeExporter(signedIn) ? { outcome: "ok" } : { outcome: "unexpected_response" };
  } catch (error) {
    return outboundFailure(error, target.pinIsStored);
  }
}

const isNodeExporter = (res: OutboundResponse) => res.status === 200 && hasNodeSeries(res.text);
