import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Ticket 05: the web app's components come from Base UI, not Radix (ADR-0014). */

const web = join(import.meta.dirname, "..");
const repo = join(web, "../..");
const pkg = JSON.parse(readFileSync(join(web, "package.json"), "utf8")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const lock = JSON.parse(readFileSync(join(repo, "package-lock.json"), "utf8")) as { packages: Record<string, unknown> };
const isRadix = (name: string) => name === "radix-ui" || name.startsWith("@radix-ui/");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" || name === "dist" ? [] : sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

describe("the web app's component library", () => {
  it("is Base UI, pinned to an exact version", () => {
    expect(pkg.dependencies["@base-ui/react"]).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("has no Radix package among the dependencies", () => {
    const names = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)];
    expect(names.filter(isRadix)).toEqual([]);
  });

  it("has no Radix package installed through the lockfile", () => {
    const installed = Object.keys(lock.packages).map((path) => path.replace(/^.*node_modules\//, ""));
    expect(installed.filter(isRadix)).toEqual([]);
  });

  it("is never imported from Radix in source", () => {
    const importers = [...sourceFiles(join(web, "src")), ...sourceFiles(join(web, "preview")), ...sourceFiles(join(web, "test"))]
      .filter((file) => !file.endsWith("dependencies.test.ts"))
      .filter((file) => /from ["'](radix-ui|@radix-ui\/)/.test(readFileSync(file, "utf8")));
    expect(importers).toEqual([]);
  });
});
