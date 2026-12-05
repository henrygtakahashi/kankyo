import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hc } from "hono/client";
import { createKankyo, createLogger, type AppType, type Clock } from "../../src/index.js";

/** A clock the test moves by hand. */
export class FakeClock implements Clock {
  #now: number;
  constructor(start = Date.UTC(2026, 11, 4, 12, 0, 0)) {
    this.#now = start;
  }
  now(): number {
    return this.#now;
  }
  advance(ms: number): void {
    this.#now += ms;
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
  /** Stops the server and starts a new one on the same database and keys. */
  restart: () => void;
  /** A fresh browser: same server, empty cookie jar. */
  newBrowser: () => Pick<Harness, "client" | "request">;
  close: () => Promise<void>;
}

/** Marks the stand-in for the built web app's index.html. */
export const WEB_APP_MARKER = "<!-- kankyo web app -->";

export async function startKankyo(): Promise<Harness> {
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

  const boot = () => {
    bootStart = logs.length;
    return createKankyo({
      databasePath: join(dir, "data", "kankyo.db"),
      keysPath: join(dir, "keys"),
      webRoot,
      clock,
      logger: createLogger((line) => logs.push(line)),
    });
  };
  let kankyo = boot();

  const browser = () => {
    const jar = new CookieJar();
    const fetchThroughJar = async (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init);
      const cookie = jar.header();
      if (cookie) req.headers.set("cookie", cookie);
      if (!req.headers.has("origin") && req.method !== "GET" && req.method !== "HEAD") {
        req.headers.set("origin", "http://localhost");
      }
      const res = await kankyo.app.request(req);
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
    restart: () => {
      kankyo.close();
      kankyo = boot();
    },
    close: async () => {
      kankyo.close();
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
