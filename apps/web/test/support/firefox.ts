import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/**
 * Headless Firefox driven over WebDriver BiDi, with Node's own WebSocket: no browser-automation
 * package. Every page it loads records CSP violations, from the page's own
 * securitypolicyviolation events and from the console.
 */
export interface Firefox {
  go(url: string): Promise<void>;
  /** Evaluates an expression in the page and returns its JSON-able value. */
  js<T = unknown>(expression: string): Promise<T>;
  waitFor(expression: string): Promise<void>;
  /** Presses keys by WebDriver key value, such as "" for Tab. */
  press(...keys: string[]): Promise<void>;
  /** Moves the pointer to the centre of the control with this role and accessible name, then clicks. */
  clickNamed(role: "button" | "radio" | "textbox", name: string): Promise<void>;
  /** CSP violations seen since the last call. */
  violations(): Promise<string[]>;
  /** A PNG of the viewport, or of this part of the page (CSS pixels from the page's top left). */
  screenshot(clip?: { x: number; y: number; width: number; height: number }): Promise<Buffer>;
  close(): void;
}

export const KEY = { TAB: "", RIGHT: "", SPACE: " " };

const RECORDER = `() => {
  const seen = [];
  Object.defineProperty(window, "__cspViolations", { value: seen });
  document.addEventListener("securitypolicyviolation", (e) =>
    seen.push(e.effectiveDirective + " blocked " + (e.blockedURI || "inline") + (e.sample ? ": " + e.sample : "")), true);
}`;

/**
 * A port nothing listens on, from the system: a random pick could land on another test's Firefox
 * (test files run in parallel), whose session is already taken.
 */
function freePort(): Promise<number> {
  return new Promise((ok, fail) => {
    const server = createServer();
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => ok(port));
    });
  });
}

/**
 * `trustCa` is a PEM root certificate the fresh profile trusts, such as Caddy's internal CA
 * when the container test runs against the deployed name. It needs NSS's certutil.
 * The browser asks for reduced motion unless `reducedMotion` is false, so layouts are measured
 * at rest rather than mid-transition.
 */
export async function launchFirefox(
  width = 1200,
  height = 900,
  { trustCa, reducedMotion = true }: { trustCa?: string; reducedMotion?: boolean } = {},
): Promise<Firefox> {
  const profile = mkdtempSync(join(tmpdir(), "kankyo-ff-"));
  writeFileSync(join(profile, "user.js"), `user_pref("ui.prefersReducedMotion", ${reducedMotion ? 1 : 0});\n`);
  if (trustCa) {
    execFileSync("certutil", ["-N", "-d", `sql:${profile}`, "--empty-password"]);
    execFileSync("certutil", ["-A", "-d", `sql:${profile}`, "-n", "trusted test root", "-t", "C,,", "-i", trustCa]);
  }
  const port = await freePort();
  const ff = spawn("firefox", ["--headless", "--no-remote", "--profile", profile, `--remote-debugging-port=${port}`], {
    stdio: "ignore",
  });
  const spawnError = new Promise<never>((_, fail) =>
    ff.on("error", (e) => fail(new Error(`Firefox is needed for the CSP test and could not start: ${e.message}`))),
  );

  let ws: WebSocket | undefined;
  for (let i = 0; i < 80 && !ws; i++) {
    try {
      const socket = new WebSocket(`ws://127.0.0.1:${port}/session`);
      await Promise.race([
        spawnError,
        new Promise((ok, fail) => {
          socket.onopen = ok;
          socket.onerror = fail;
        }),
      ]);
      ws = socket;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Firefox is needed")) throw error;
      await sleep(250);
    }
  }
  if (!ws) throw new Error("Firefox did not open its WebDriver BiDi port");
  const socket = ws;

  let id = 0;
  const pending = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void }>();
  const consoleViolations: string[] = [];
  socket.onmessage = (m: MessageEvent<string>) => {
    const msg = JSON.parse(m.data) as {
      id?: number;
      type?: string;
      method?: string;
      params?: { text?: string };
      result?: unknown;
      error?: string;
      message?: string;
    };
    if (msg.method === "log.entryAdded" && /content.security.policy/i.test(msg.params?.text ?? "")) {
      consoleViolations.push(msg.params!.text!);
    }
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.type === "error") fail(new Error(`${msg.error}: ${msg.message}`));
      else ok(msg.result);
    }
  };
  const send = <T>(method: string, params: object) =>
    new Promise<T>((ok, fail) => {
      const n = ++id;
      pending.set(n, { ok: ok as (v: unknown) => void, fail });
      socket.send(JSON.stringify({ id: n, method, params }));
    });

  await send("session.new", { capabilities: {} });
  await send("session.subscribe", { events: ["log.entryAdded"] });
  const { contexts } = await send<{ contexts: { context: string }[] }>("browsingContext.getTree", {});
  const context = contexts[0]!.context;
  await send("browsingContext.setViewport", { context, viewport: { width, height } });
  await send("script.addPreloadScript", { functionDeclaration: RECORDER });

  const js = async <T>(expression: string): Promise<T> => {
    const res = await send<{ type: string; result?: { value?: string }; exceptionDetails?: { text: string } }>(
      "script.evaluate",
      // Serialized in the page, so values come back as plain JSON rather than BiDi remote values.
      { expression: `(async () => JSON.stringify(await (${expression})))()`, target: { context }, awaitPromise: true },
    );
    if (res.type === "exception") throw new Error(`in the page: ${res.exceptionDetails?.text}`);
    const json = res.result?.value;
    return (json === undefined ? undefined : JSON.parse(json)) as T;
  };

  return {
    go: async (url) => {
      await send("browsingContext.navigate", { context, url, wait: "complete" });
    },
    js,
    waitFor: async (expression) => {
      for (let i = 0; i < 80; i++) {
        if (await js<boolean>(expression)) return;
        await sleep(100);
      }
      throw new Error(`timed out waiting for ${expression}`);
    },
    press: async (...keys) => {
      await send("input.performActions", {
        context,
        actions: [
          {
            type: "key",
            id: "keyboard",
            actions: keys.flatMap((value) => [
              { type: "keyDown", value },
              { type: "keyUp", value },
            ]),
          },
        ],
      });
    },
    clickNamed: async (role, name) => {
      // A small accessible-name lookup: aria-label, an associated <label>, else the text.
      const box = await js<{ x: number; y: number } | null>(`(() => {
        const selectors = { button: "button, [role=button]", radio: "[role=radio]", textbox: "input:not([type]), input[type=text], textarea" };
        const nameOf = (el) => (el.getAttribute("aria-label") ?? el.labels?.[0]?.textContent ?? el.textContent ?? "").trim();
        const el = [...document.querySelectorAll(selectors[${JSON.stringify(role)}])].find((e) => nameOf(e) === ${JSON.stringify(name)});
        const r = el?.getBoundingClientRect();
        return r ? { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) } : null;
      })()`);
      if (!box) throw new Error(`no ${role} named ${name}`);
      await send("input.performActions", {
        context,
        actions: [
          {
            type: "pointer",
            id: "mouse",
            actions: [
              { type: "pointerMove", x: box.x, y: box.y },
              { type: "pointerDown", button: 0 },
              { type: "pause", duration: 50 },
              { type: "pointerUp", button: 0 },
            ],
          },
        ],
      });
    },
    violations: async () => {
      await sleep(200);
      const fromPage = await js<string[]>("window.__cspViolations.splice(0)");
      return [...fromPage, ...consoleViolations.splice(0)];
    },
    screenshot: async (clip) => {
      const { data } = await send<{ data: string }>("browsingContext.captureScreenshot", {
        context,
        origin: clip ? "document" : "viewport",
        ...(clip ? { clip: { type: "box", ...clip } } : {}),
      });
      return Buffer.from(data, "base64");
    },
    close: () => {
      socket.close();
      ff.kill();
      rmSync(profile, { recursive: true, force: true });
    },
  };
}
