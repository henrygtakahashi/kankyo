import { Agent as HttpAgent, request as httpRequest, type ClientRequestArgs, type RequestOptions } from "node:http";
import { Agent as HttpsAgent, request as httpsRequest } from "node:https";
import type { Duplex } from "node:stream";
import { checkServerIdentity, connect as tlsConnect, type TLSSocket } from "node:tls";

/**
 * Kankyō's only way to call an Instance. TLS is never turned off (ADR-0009): a certificate must
 * either be trusted by the system's CAs and match the host, or be the exact certificate the
 * owner pinned. A pinned certificate replaces CA trust for that one Instance, and a request is
 * written to the socket only after the certificate has passed.
 */
export interface OutboundRequest {
  url: URL;
  method: string;
  headers?: Record<string, string>;
  body?: string;
  /** The SHA-256 fingerprint pinned for this Instance, if any. */
  pin: string | null;
  timeoutMs: number;
}

export interface OutboundResponse {
  status: number;
  contentType: string;
  text: string;
}

/** Why a call didn't get an answer. Its message never carries the URL, body or any secret. */
export class OutboundError extends Error {
  constructor(
    readonly kind: "unreachable" | "untrusted_certificate" | "pin_mismatch",
    /** The fingerprint the Instance presented, for the certificate kinds. */
    readonly fingerprint?: string,
  ) {
    super(kind === "unreachable" ? "instance unreachable" : `certificate refused: ${kind}`);
    this.name = "OutboundError";
  }
}

/**
 * An agent whose sockets are handed to the request only once the certificate is verified, and
 * never reused across requests. Node's http Agent waits for createConnection's callback.
 */
class VerifyingHttpsAgent extends HttpsAgent {
  constructor(
    private readonly pin: string | null,
    private readonly onRefused: (error: OutboundError) => void,
  ) {
    super({ keepAlive: false });
  }

  override createConnection(
    options: ClientRequestArgs,
    done?: (error: Error | null, stream: Duplex) => void,
  ): Duplex | null | undefined {
    const host = options.hostname ?? options.host ?? "localhost";
    const socket: TLSSocket = tlsConnect({
      host,
      port: Number(options.port ?? 443),
      // An IP address can't be a TLS server name.
      ...(/^[\d.]+$|:/.test(host) ? {} : { servername: host }),
      // Verification happens below, for both the CA and the pinned case, before any byte is sent.
      rejectUnauthorized: false,
    });
    socket.once("secureConnect", () => {
      const cert = socket.getPeerCertificate();
      const fingerprint = cert.fingerprint256;
      let refusal: OutboundError | undefined;
      if (this.pin !== null) {
        if (fingerprint !== this.pin) refusal = new OutboundError("pin_mismatch", fingerprint);
      } else if (!socket.authorized || checkServerIdentity(host, cert) !== undefined) {
        refusal = new OutboundError("untrusted_certificate", fingerprint);
      }
      if (refusal) {
        socket.destroy();
        this.onRefused(refusal);
        done?.(refusal, socket);
      } else {
        done?.(null, socket);
      }
    });
    socket.once("error", (error: Error) => done?.(error, socket));
    return undefined;
  }
}

export function outbound(req: OutboundRequest): Promise<OutboundResponse> {
  return new Promise((resolve, reject) => {
    let refused: OutboundError | undefined;
    const fail = (error: unknown) => reject(error instanceof OutboundError ? error : (refused ?? new OutboundError("unreachable")));
    const https = req.url.protocol === "https:";
    const options: RequestOptions = {
      method: req.method,
      headers: { accept: "application/json", ...req.headers },
      timeout: req.timeoutMs,
      agent: https ? new VerifyingHttpsAgent(req.pin, (e) => (refused = e)) : new HttpAgent({ keepAlive: false }),
    };
    const call = (https ? httpsRequest : httpRequest)(req.url, options, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => (text += chunk));
      res.on("end", () => {
        clearTimeout(deadline);
        resolve({ status: res.statusCode ?? 0, contentType: res.headers["content-type"] ?? "", text });
      });
      res.on("error", fail);
    });
    // The socket timeout covers idle sockets; this covers the whole call.
    const deadline = setTimeout(() => call.destroy(new OutboundError("unreachable")), req.timeoutMs);
    call.on("timeout", () => call.destroy(new OutboundError("unreachable")));
    call.on("error", (error) => {
      clearTimeout(deadline);
      fail(error);
    });
    call.end(req.body);
  });
}
