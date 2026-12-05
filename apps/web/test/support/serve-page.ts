import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { securityHeaders } from "@kankyo/server";
import { Hono } from "hono";
import { build } from "vite";

const web = join(import.meta.dirname, "../..");

/**
 * Builds one test page (an index.html under apps/web/test) like production and serves it through
 * the server's own security headers. Returns its URL and a stop function.
 */
export async function servePage(page: string): Promise<{ url: string; stop: () => void }> {
  const out = mkdtempSync(join(tmpdir(), "kankyo-page-"));
  await build({
    configFile: join(web, "vite.config.ts"),
    root: web,
    logLevel: "error",
    build: { outDir: out, emptyOutDir: true, sourcemap: false, rollupOptions: { input: join(web, page) } },
  });
  const app = new Hono().use(securityHeaders).use("*", serveStatic({ root: out }));
  const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 });
  await new Promise((ok) => server.once("listening", ok));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/${page}`,
    stop: () => {
      server.close();
      rmSync(out, { recursive: true, force: true });
    },
  };
}
