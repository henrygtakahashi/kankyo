import { BlockList, isIP } from "node:net";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";

/**
 * The client's address, for login rate limiting (ADR-0013). It is the connection's peer, unless
 * that peer is a trusted proxy: then it is the last address in X-Forwarded-For, the one the
 * proxy appended itself. A forwarded header from any other source is ignored, so forging it
 * doesn't escape the limit.
 */
export function clientAddressResolver(trustedProxies: readonly string[]) {
  const trusted = new BlockList();
  for (const entry of trustedProxies) {
    const [address, prefix] = entry.split("/");
    const family = isIP(address!) === 6 ? "ipv6" : "ipv4";
    if (isIP(address!) === 0) throw new Error(`trusted proxy is not an IP address or range: ${entry}`);
    if (prefix === undefined) trusted.addAddress(address!, family);
    else trusted.addSubnet(address!, Number(prefix), family);
  }

  return (c: Context): string => {
    const peer = normalize(peerAddress(c));
    if (peer === undefined) return "unknown";
    if (trustedProxies.length === 0 || !trusted.check(peer, isIP(peer) === 6 ? "ipv6" : "ipv4")) return peer;
    const forwarded = normalize(c.req.header("x-forwarded-for")?.split(",").at(-1)?.trim());
    return forwarded ?? peer;
  };
}

function peerAddress(c: Context): string | undefined {
  try {
    return getConnInfo(c).remote.address;
  } catch {
    return undefined;
  }
}

/** Valid IPs only; an IPv4-mapped IPv6 address (::ffff:a.b.c.d) becomes plain IPv4. */
function normalize(address: string | undefined): string | undefined {
  if (address === undefined) return undefined;
  const plain = address.toLowerCase().startsWith("::ffff:") && isIP(address.slice(7)) === 4 ? address.slice(7) : address;
  return isIP(plain) === 0 ? undefined : plain;
}
