import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { hasUser } from "./access.js";
import type { AppContext } from "./shared/context.js";
import { currentSession } from "./sessions.js";

/**
 * Serves the built web app. Pages are gated here, before any HTML goes out: first run and
 * login are the only pages reachable without a session (spec, user story 12).
 */
export function pageRoutes(ctx: AppContext, webRoot: string) {
  // Read on every page request, never cached: a rebuild renames the hashed assets, and a stale
  // index.html would point at files that no longer exist.
  const loadIndex = () => readFile(join(webRoot, "index.html"), "utf8");

  return new Hono()
    .get("/assets/*", serveStatic({ root: webRoot }))
    .get("*", async (c, next) => {
      // Other files of the build (icons and such) are public; index.html itself is a page.
      const path = c.req.path;
      if (extname(path) !== "" && path !== "/index.html") return serveStatic({ root: webRoot })(c, next);

      const page = c.req.path === "/index.html" ? "/" : path;
      const target = redirectFor(page);
      if (target) return c.redirect(target, 302);
      c.header("Cache-Control", "no-store");
      return c.html(await loadIndex());

      function redirectFor(p: string): string | undefined {
        if (!hasUser(ctx)) return p === "/setup" ? undefined : "/setup";
        const signedIn = currentSession(ctx, c) !== undefined;
        if (p === "/login") return signedIn ? "/" : undefined;
        if (p === "/setup") return signedIn ? "/" : "/login";
        return signedIn ? undefined : "/login";
      }
    });
}
