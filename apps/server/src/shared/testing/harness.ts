import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hc } from "hono/client";
import type { AppKey, IntegrationDeclaration } from "@kankyo/core";
import { createKankyo, createLogger, type AppType, type Clock } from "../../index.js";

/** A clock the test moves by hand. Moving it runs every timer that falls due, in order. */
export class FakeClock implements Clock {
  #now: number;
  #timers: { at: number; run: () => void }[] = [];
  constructor(start = Date.UTC(2026, 11, 4, 12, 0, 0)) {
    this.#now = start;
  }
  now(): number {
    return this.#now;
  }
  after(ms: number, run: () => void): () => void {
    const timer = { at: this.#now + ms, run };
    this.#timers.push(timer);
    return () => {
      this.#timers = this.#timers.filter((t) => t !== timer);
    };
  }
  advance(ms: number): void {
    const until = this.#now + ms;
    for (;;) {
      const due = this.#timers.filter((t) => t.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.#timers = this.#timers.filter((t) => t !== due);
      this.#now = Math.max(this.#now, due.at);
      due.run();
    }
    this.#now = until;
  }
}

/** Keeps cookies between requests like a browser would. Secure is honored by the browser, not here. */
class CookieJar {
  #cookies = new Map<string, string>();
  header(): string | undefined {
    if (this.#cookies.size === 0) return undefined;
    return [...this.#cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  store(setCookies: string[]): void {
    for (const raw of setCookies) {
      const [pair, ...attrs] = raw.split(";");
      const eq = pair!.indexOf("=");
      const name = pair!.slice(0, eq).trim();
      const value = pair!.slice(eq + 1).trim();
      const maxAge = attrs.find((a) => a.trim().toLowerCase().startsWith("max-age="));
      if (value === "" || (maxAge && Number(maxAge.split("=")[1]) <= 0)) this.#cookies.delete(name);
      else this.#cookies.set(name, value);
    }
  }
}

export interface Harness {
  dir: string;
  clock: FakeClock;
  /** Every line the server logged, across restarts. */
  logs: string[];
  /** Lines logged by the current boot only. */
  bootLogs: () => string[];
  client: ReturnType<typeof hc<AppType>>;
  /** Raw request through the same cookie jar, for page routes. */
  request: (path: string, init?: RequestInit) => Promise<Response>;
  /** Every response received, so secrets can be checked across a scenario. */
  responses: { status: number; headers: Headers; body: string }[];
  /** Stops the server and starts a new one on the same database and keys, with new options if given. */
  restart: (options?: KankyoOptions) => void;
  /** Resolves once every poll in flight has finished. */
  idle: () => Promise<void>;
  /** Moves the clock, then waits for the polls that fell due. */
  tick: (ms: number) => Promise<void>;
  /** A fresh browser: same server, empty cookie jar. `address` is the TCP peer it connects from. */
  newBrowser: (options?: BrowserOptions) => Pick<Harness, "client" | "request">;
  close: () => Promise<void>;
}

/** Marks the stand-in for the built web app's index.html. */
export const WEB_APP_MARKER = "<!-- kankyo web app -->";

export interface BrowserOptions {
  /** The address the server sees the connection come from. Default 127.0.0.1. */
  address?: string;
  /** Headers added to every request, such as a forwarded header set by a proxy. */
  headers?: Record<string, string>;
  /** Like a browser, send ORIGIN on state-changing requests unless one is given. Default true. */
  sendOrigin?: boolean;
}

export interface KankyoOptions {
  /** Addresses or CIDR ranges of the reverse proxy whose forwarded header is trusted. */
  trustedProxies?: string[];
  /** How long a call to an Instance may take before it counts as unreachable. Default 500 ms. */
  outboundTimeoutMs?: number;
  /** The Capability declarations to run with, such as an older Kankyō's. Default: today's. */
  integrationFor?: (app: AppKey) => IntegrationDeclaration;
}

/** The origin the test server expects state-changing requests to come from. */
export const ORIGIN = "http://localhost";

export async function startKankyo(options: KankyoOptions = {}): Promise<Harness> {
  const dir = await mkdtemp(join(tmpdir(), "kankyo-test-"));
  const webRoot = join(dir, "web");
  await mkdir(join(webRoot, "assets"), { recursive: true });
  await writeFile(join(webRoot, "index.html"), `<!doctype html>${WEB_APP_MARKER}<div id="root"></div>`);
  await writeFile(join(webRoot, "assets", "app.js"), "console.log('kankyo')");
  await writeFile(join(webRoot, "theme.js"), "/* theme boot */");
  const clock = new FakeClock();
  const logs: string[] = [];
  const responses: Harness["responses"] = [];
  let bootStart = 0;

  const boot = (current: KankyoOptions) => {
    bootStart = logs.length;
    return createKankyo({
      databasePath: join(dir, "data", "kankyo.db"),
      keysPath: join(dir, "keys"),
      webRoot,
      clock,
      logger: createLogger((line) => logs.push(line)),
      origin: ORIGIN,
      trustedProxies: current.trustedProxies ?? [],
      outboundTimeoutMs: current.outboundTimeoutMs ?? 500,
      ...(current.integrationFor ? { integrationFor: current.integrationFor } : {}),
    });
  };
  let kankyo = boot(options);

  const browser = ({ address = "127.0.0.1", headers = {}, sendOrigin = true }: BrowserOptions = {}) => {
    const jar = new CookieJar();
    const fetchThroughJar = async (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init);
      const cookie = jar.header();
      if (cookie) req.headers.set("cookie", cookie);
      for (const [name, value] of Object.entries(headers)) if (!req.headers.has(name)) req.headers.set(name, value);
      if (sendOrigin && !req.headers.has("origin") && req.method !== "GET" && req.method !== "HEAD") {
        req.headers.set("origin", ORIGIN);
      }
      // What @hono/node-server hands the app: the incoming socket, here with a chosen peer address.
      const env = { incoming: { socket: { remoteAddress: address } } };
      const res = await kankyo.app.request(req, undefined, env);
      jar.store(res.headers.getSetCookie());
      const body = await res.clone().text();
      responses.push({ status: res.status, headers: res.headers, body });
      return res;
    };
    return {
      client: hc<AppType>("http://localhost", { fetch: fetchThroughJar }),
      request: (path: string, init?: RequestInit) => fetchThroughJar(`http://localhost${path}`, init),
    };
  };
  const first = browser();

  return {
    dir,
    clock,
    logs,
    bootLogs: () => logs.slice(bootStart),
    client: first.client,
    request: first.request,
    responses,
    newBrowser: browser,
    restart: (next = options) => {
      // The old server's timers stop at once; its Pi-hole logouts finish in the background.
      void kankyo.close();
      kankyo = boot(next);
    },
    idle: () => kankyo.idle(),
    tick: async (ms) => {
      clock.advance(ms);
      await kankyo.idle();
    },
    close: async () => {
      await kankyo.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

const SETUP_CODE = /setup code: ([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})/;

/** The setup code as an operator would read it from the container log. */
export function setupCodeFrom(lines: string[]): string | undefined {
  for (const line of lines) {
    const match = SETUP_CODE.exec(line);
    if (match) return match[1];
  }
  return undefined;
}

/** The owner's password in tests that start signed in. */
export const OWNER_PASSWORD = "correct horse battery staple";

/** A Kankyō whose first run is done, with its first browser signed in as "owner". */
export async function startSignedIn(options: KankyoOptions = {}): Promise<Harness> {
  const kankyo = await startKankyo(options);
  const code = setupCodeFrom(kankyo.bootLogs())!;
  const setup = await kankyo.client.api.setup.$post({ json: { code, username: "owner", password: OWNER_PASSWORD } });
  if (setup.status !== 201) throw new Error(`setup failed: ${setup.status}`);
  const login = await kankyo.client.api.login.$post({ json: { username: "owner", password: OWNER_PASSWORD } });
  if (login.status !== 204) throw new Error(`login failed: ${login.status}`);
  return kankyo;
}
