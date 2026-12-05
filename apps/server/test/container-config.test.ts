import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Guards on the container's build and run files (ticket 11), so a later edit can't quietly
 * drop the pin, the hardening or the no-port rule. The container itself is checked by running
 * it (docs/deployment.md); this only reads the files.
 */
const root = new URL("../../../", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, root), "utf8");
const dockerfile = read("Dockerfile");
const compose = read("compose.yaml");
const ignored = read(".dockerignore").split("\n").map((l) => l.trim());
/** compose.yaml without its comments. */
const composeSettings = compose.replace(/#.*$/gm, "");

describe("the Dockerfile", () => {
  it("pins the base image by version and digest, and builds every stage on it", () => {
    expect(dockerfile).toMatch(/^ARG NODE_IMAGE=docker\.io\/library\/node:\d+\.\d+\.\d+-[a-z]+-slim@sha256:[0-9a-f]{64}$/m);
    const froms = dockerfile.match(/^FROM .*$/gm) ?? [];
    expect(froms.length).toBeGreaterThan(0);
    for (const from of froms) expect(from).toMatch(/^FROM \$\{NODE_IMAGE\}( AS \w+)?$/);
  });

  it("runs as the non-root node user", () => {
    const users = dockerfile.match(/^USER .*$/gm) ?? [];
    expect(users.at(-1)).toBe("USER node");
  });

  it("copies the whole server dist folder, so the .sql migrations ship", () => {
    expect(dockerfile).toContain("COPY --from=build /src/apps/server/dist ./apps/server/dist");
  });

  it("declares /data and /keys as its volumes", () => {
    expect(dockerfile).toContain('VOLUME ["/data", "/keys"]');
  });
});

describe("the build context", () => {
  it("never holds secrets or local data", () => {
    for (const entry of [".env", ".env.*", "data", "keys", ".git"]) expect(ignored).toContain(entry);
  });
});

describe("compose.yaml", () => {
  it("publishes no port and joins the external proxy network", () => {
    expect(composeSettings).not.toMatch(/^\s*ports:/m);
    expect(composeSettings).toMatch(/^networks:\n {2}proxy:\n {4}external: true$/m);
  });

  it("runs read-only, as uid 1000, with every capability dropped and no new privileges", () => {
    expect(composeSettings).toMatch(/^ {4}read_only: true$/m);
    expect(composeSettings).toMatch(/^ {4}user: "1000:1000"$/m);
    expect(composeSettings).toMatch(/^ {4}cap_drop: \[ALL\]$/m);
    expect(composeSettings).toContain('"no-new-privileges:true"');
  });

  it("mounts /data and /keys", () => {
    expect(composeSettings).toMatch(/:\/data$/m);
    expect(composeSettings).toMatch(/:\/keys$/m);
  });

  it("documents the three settings, and holds no credential and no Docker secret", () => {
    for (const name of ["HOST", "KANKYO_ORIGIN", "KANKYO_TRUSTED_PROXIES"]) expect(composeSettings).toMatch(new RegExp(`^ {6}${name}: `, "m"));
    expect(composeSettings).not.toMatch(/^\s*secrets:/m);
    expect(composeSettings).not.toMatch(/password|secret|token|_KEY\b|master/i);
  });
});
