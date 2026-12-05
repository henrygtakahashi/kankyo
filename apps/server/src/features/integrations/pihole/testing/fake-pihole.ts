/**
 * A fake Pi-hole for Seam 1: a real localhost HTTP(S) server that replays the responses recorded
 * from the owner's Pi-hole (./fixtures), records every request it receives, and can be scripted
 * to fail. Later tickets add the Data point and Action endpoints and the expired-SID script.
 */
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { createServer as createHttpsServer, type Server as HttpsServer } from "node:https";
import type { AddressInfo, Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SID_PLACEHOLDER, type PiholeFixture } from "./fixture-hygiene.js";

function fixture(name: string): PiholeFixture {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8")) as PiholeFixture;
}

/** A request as the fake received it. */
export interface ReceivedRequest {
  method: string;
  path: string;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

interface Certificate {
  key: string;
  cert: string;
  /** SHA-256 fingerprint as Node formats it: upper-case hex pairs separated by colons. */
  fingerprint: string;
}

/** A self-signed certificate made with the system's openssl, so no private key is committed. */
function selfSignedCertificate(): Certificate {
  const dir = mkdtempSync(join(tmpdir(), "fake-pihole-cert-"));
  try {
    const key = join(dir, "key.pem");
    const cert = join(dir, "cert.pem");
    execFileSync(
      "openssl",
      ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes"]
        .concat(["-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=fake-pihole"])
        .concat(["-addext", "subjectAltName=IP:127.0.0.1"]),
      { stdio: "ignore" },
    );
    const pem = readFileSync(cert, "utf8");
    return { key: readFileSync(key, "utf8"), cert: pem, fingerprint: new X509Certificate(pem).fingerprint256 };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export interface FakePiholeOptions {
  /** Serve HTTPS with a self-signed certificate instead of plain HTTP. */
  tls?: boolean;
}

export interface FakePihole {
  /** Base URL, such as http://127.0.0.1:41234. */
  url: string;
  /** The app password it accepts. */
  password: string;
  /** Every request received, in order. */
  requests: ReceivedRequest[];
  /** The fingerprint of the certificate it serves now (TLS only). */
  fingerprint: () => string;
  /** From now on, accept only this password (the owner changed the app password). */
  setPassword: (password: string) => void;
  /** Stop answering: requests are accepted and never answered, so callers time out. */
  hang: () => void;
  /** Serve a new self-signed certificate from the next connection on (TLS only). */
  rotateCertificate: () => void;
  /** SIDs it handed out that haven't been logged out. */
  openSessions: () => string[];
  close: () => Promise<void>;
}

export async function startFakePihole(options: FakePiholeOptions = {}): Promise<FakePihole> {
  let password = "fake-pihole app password";
  let hanging = false;
  let certificate = options.tls ? selfSignedCertificate() : undefined;
  let nextSid = 1;
  const sessions = new Set<string>();
  const requests: ReceivedRequest[] = [];
  const sockets = new Set<Socket>();

  const replay = (res: ServerResponse, recorded: PiholeFixture, sid?: string) => {
    const text = recorded.body === null ? "" : JSON.stringify(recorded.body);
    res.writeHead(recorded.status, recorded.contentType ? { "content-type": recorded.contentType } : {});
    res.end(sid ? text.split(SID_PLACEHOLDER).join(sid) : text);
  };

  const handle = (req: IncomingMessage, res: ServerResponse) => {
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk.toString()));
    req.on("end", () => {
      const path = new URL(req.url ?? "/", "http://fake").pathname;
      requests.push({ method: req.method ?? "", path, headers: req.headers, body });
      if (hanging) return;
      const sid = req.headers["x-ftl-sid"] ?? req.headers.sid;
      if (path === "/api/auth" && req.method === "POST") {
        const sent = (JSON.parse(body || "{}") as { password?: unknown }).password;
        if (sent !== password) return replay(res, fixture("auth-wrong-password"));
        const fresh = `fake-sid-${nextSid++}`;
        sessions.add(fresh);
        return replay(res, fixture("auth-ok"), fresh);
      }
      if (typeof sid !== "string" || !sessions.has(sid)) return replay(res, fixture("auth-no-sid"));
      if (path === "/api/auth" && req.method === "DELETE") {
        sessions.delete(sid);
        return replay(res, fixture("auth-logout"));
      }
      res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
      res.end('{"error":{"key":"not_found","message":"Not found","hint":null}}');
    });
  };

  const server: Server | HttpsServer = certificate
    ? createHttpsServer({ key: certificate.key, cert: certificate.cert }, handle)
    : createHttpServer(handle);
  server.on("connection", (socket: Socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `${certificate ? "https" : "http"}://127.0.0.1:${port}`,
    get password() {
      return password;
    },
    requests,
    fingerprint: () => {
      if (!certificate) throw new Error("the fake Pi-hole serves plain HTTP");
      return certificate.fingerprint;
    },
    setPassword: (next) => {
      password = next;
    },
    hang: () => {
      hanging = true;
    },
    rotateCertificate: () => {
      if (!certificate) throw new Error("the fake Pi-hole serves plain HTTP");
      certificate = selfSignedCertificate();
      (server as HttpsServer).setSecureContext({ key: certificate.key, cert: certificate.cert });
    },
    openSessions: () => [...sessions],
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
