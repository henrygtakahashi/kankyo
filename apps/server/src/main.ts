import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { systemClock } from "./shared/clock.js";
import { createKankyo } from "./shared/kankyo.js";
import { createLogger } from "./shared/logger.js";

/**
 * Process entry point. In the container, /data and /keys are volumes. In development they
 * default to folders at the repository root, which .gitignore keeps out of git.
 *
 * HOST defaults to 127.0.0.1, so a development server is reachable from this machine only. The
 * container sets HOST=0.0.0.0 and is reached through Caddy alone (docs/deployment.md).
 */
const repoRoot = resolve(fileURLToPath(import.meta.url), "../../../..");
const env = process.env;

const logger = createLogger((line) => process.stdout.write(`${line}\n`));
const hostname = env.HOST ?? "127.0.0.1";
const port = Number(env.PORT ?? 3000);
const kankyo = createKankyo({
  databasePath: join(env.KANKYO_DATA_DIR ?? join(repoRoot, "data"), "kankyo.db"),
  keysPath: env.KANKYO_KEYS_DIR ?? join(repoRoot, "keys"),
  webRoot: env.KANKYO_WEB_ROOT ?? join(repoRoot, "apps/web/dist"),
  clock: systemClock,
  logger,
  // Behind Caddy: KANKYO_ORIGIN=https://kankyo.home.arpa and KANKYO_TRUSTED_PROXIES=<Caddy's
  // fixed address on the proxy network> (docs/deployment.md).
  origin: env.KANKYO_ORIGIN ?? `http://localhost:${port}`,
  trustedProxies: (env.KANKYO_TRUSTED_PROXIES ?? "").split(",").map((s) => s.trim()).filter(Boolean),
});
const server = serve({ fetch: kankyo.app.fetch, hostname, port }, (info) => {
  logger.info("http: listening", { url: `http://${hostname === "127.0.0.1" ? "localhost" : hostname}:${info.port}` });
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    logger.info("shutdown", { signal });
    // Stop taking requests, then stop polling and log out of every Instance before exiting.
    server.close(() => {
      void kankyo.close().finally(() => process.exit(0));
    });
  });
}
