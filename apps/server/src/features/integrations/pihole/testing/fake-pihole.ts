/**
 * A fake Pi-hole for Seam 1: a real localhost HTTP(S) server that replays the responses recorded
 * from the owner's Pi-hole (./fixtures), records every request it receives, and can be scripted
 * to fail: reject the password, hang, change its certificate, expire its sessions. It also takes
 * Pause and Resume (POST /api/dns/blocking), answering in the shape of the recorded blocking
 * state; the recorder never pauses the real Pi-hole, so that answer isn't recorded.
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
  /**
   * From now on, hold every answer until the returned function is called, as a slow Pi-hole
   * would: requests are received (and recorded) at once, answered on release.
   */
  hold: () => () => void;
  /** Serve a new self-signed certificate from the next connection on (TLS only). */
  rotateCertificate: () => void;
  /** SIDs it handed out that haven't been logged out. */
  openSessions: () => string[];
  /** From now on, answer the 24-hour summary with these numbers. */
  setSummary: (summary: { total: number; percentBlocked: number }) => void;
  /** From now on, answer the blocking state with this one (timer in seconds, or null). */
  setBlocking: (blocking: { blocking: "enabled" | "disabled" | "failed"; timer: number | null }) => void;
  /** Forget every session, as Pi-hole does when a SID expires: the next call with one gets 401. */
  expireSessions: () => void;
  close: () => Promise<void>;
}

export async function startFakePihole(options: FakePiholeOptions = {}): Promise<FakePihole> {
  let password = "fake-pihole app password";
  let hanging = false;
  let held: (() => void)[] | undefined;
  let certificate = options.tls ? selfSignedCertificate() : undefined;
  let nextSid = 1;
  const sessions = new Set<string>();
  let summary: { total: number; percentBlocked: number } | undefined;
  let blocking: { blocking: string; timer: number | null } | undefined;
  /** A recorded body with some of its fields replaced, as Pi-hole would answer then. */
  const patched = (name: string, patch: (body: Record<string, unknown>) => void): PiholeFixture => {
    const recorded = fixture(name);
    const body = structuredClone(recorded.body) as Record<string, unknown>;
    patch(body);
    return { ...recorded, body };
  };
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
      if (held) return void held.push(() => answer(req, res, path, body));
      answer(req, res, path, body);
    });
  };

  const answer = (req: IncomingMessage, res: ServerResponse, path: string, body: string) => {
    const sid = req.headers["x-ftl-sid"] ?? req.headers.sid;
    if (path === "/api/auth" && req.method === "POST") {
      const sent = (JSON.parse(body || "{}") as { password?: unknown }).password;
      if (sent !== password) return replay(res, fixture("auth-wrong-password"));
      const fresh = `fake-sid-${nextSid++}`;
      sessions.add(fresh);
      return replay(res, fixture("auth-ok"), fresh);
    }
    if (typeof sid !== "string") return replay(res, fixture("auth-no-sid"));
    if (!sessions.has(sid)) return replay(res, fixture("expired-sid"));
    if (path === "/api/dns/blocking" && req.method === "GET") {
      return replay(
        res,
        patched("dns-blocking", (body) => {
          if (blocking) Object.assign(body, blocking);
        }),
      );
    }
    if (path === "/api/dns/blocking" && req.method === "POST") {
      const sent = JSON.parse(body || "{}") as { blocking?: unknown; timer?: unknown };
      if (typeof sent.blocking !== "boolean") {
        res.writeHead(400, { "content-type": "application/json; charset=utf-8" });
        return res.end('{"error":{"key":"bad_request","message":"Invalid request","hint":null}}');
      }
      blocking = sent.blocking
        ? { blocking: "enabled", timer: null }
        : { blocking: "disabled", timer: typeof sent.timer === "number" ? sent.timer : null };
      return replay(
        res,
        patched("dns-blocking", (body) => {
          Object.assign(body, blocking);
        }),
      );
    }
    if (path === "/api/stats/summary" && req.method === "GET") {
      return replay(
        res,
        patched("stats-summary", (body) => {
          const queries = body.queries as Record<string, unknown>;
          if (summary) Object.assign(queries, { total: summary.total, percent_blocked: summary.percentBlocked });
        }),
      );
    }
    if (path === "/api/auth" && req.method === "DELETE") {
      sessions.delete(sid);
      return replay(res, fixture("auth-logout"));
    }
    res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
    res.end('{"error":{"key":"not_found","message":"Not found","hint":null}}');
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
    hold: () => {
      const queue: (() => void)[] = [];
      held = queue;
      return () => {
        if (held === queue) held = undefined;
        for (const reply of queue.splice(0)) reply();
      };
    },
    rotateCertificate: () => {
      if (!certificate) throw new Error("the fake Pi-hole serves plain HTTP");
      certificate = selfSignedCertificate();
      (server as HttpsServer).setSecureContext({ key: certificate.key, cert: certificate.cert });
    },
    openSessions: () => [...sessions],
    setSummary: (next) => {
      summary = next;
    },
    setBlocking: (next) => {
      blocking = next;
    },
    expireSessions: () => sessions.clear(),
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
