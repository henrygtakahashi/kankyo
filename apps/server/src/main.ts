import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { systemClock } from "./clock.js";
import { createKankyo } from "./kankyo.js";
import { createLogger } from "./logger.js";

/**
 * Process entry point. In the container, /data and /keys are volumes. In development they
 * default to folders at the repository root, which .gitignore keeps out of git.
 *
 * HOST defaults to 127.0.0.1: until login is rate-limited (slice 1, ticket 02) Kankyō must be
 * reachable from localhost only (docs/deployment.md).
 */
const repoRoot = resolve(fileURLToPath(import.meta.url), "../../../..");
const env = process.env;

const logger = createLogger((line) => process.stdout.write(`${line}\n`));
const kankyo = await createKankyo({
  databasePath: join(env.KANKYO_DATA_DIR ?? join(repoRoot, "data"), "kankyo.db"),
  keysPath: env.KANKYO_KEYS_DIR ?? join(repoRoot, "keys"),
  webRoot: env.KANKYO_WEB_ROOT ?? join(repoRoot, "apps/web/dist"),
  clock: systemClock,
  logger,
});

const hostname = env.HOST ?? "127.0.0.1";
const port = Number(env.PORT ?? 3000);
const server = serve({ fetch: kankyo.app.fetch, hostname, port }, (info) => {
  logger.info("http: listening", { url: `http://${hostname === "127.0.0.1" ? "localhost" : hostname}:${info.port}` });
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    logger.info("shutdown", { signal });
    server.close(() => void kankyo.close().then(() => process.exit(0)));
  });
}
