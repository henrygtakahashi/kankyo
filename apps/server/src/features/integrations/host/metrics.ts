/** The username node_exporter's web config accepts; the Credential is its password (ADR-0016). */
export const HOST_USERNAME = "kankyo";

/** The Authorization header for node_exporter's basic auth. Never logged. */
export const basicAuth = (password: string) => `Basic ${Buffer.from(`${HOST_USERNAME}:${password}`).toString("base64")}`;

/** True when a page in Prometheus's text format has at least one `node_` series: node_exporter's. */
export const hasNodeSeries = (text: string) => /^node_[a-zA-Z0-9_]*[{ ]/m.test(text);
