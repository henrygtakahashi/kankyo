// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInThisContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";

const web = join(process.cwd(), "apps/web");
const bootScript = readFileSync(join(web, "public/theme.js"), "utf8");

/** Runs the boot script the way the browser does: as a classic script, before the app. */
function boot() {
  runInThisContext(bootScript);
  return document.documentElement.getAttribute("data-theme");
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  vi.restoreAllMocks();
});

describe("the theme boot script", () => {
  it("leaves a device that never chose on System: the device's setting decides", () => {
    expect(boot()).toBeNull();
  });

  it("applies a stored Light or Dark choice", () => {
    localStorage.setItem("kankyo.theme", "dark");
    expect(boot()).toBe("dark");

    localStorage.setItem("kankyo.theme", "light");
    expect(boot()).toBe("light");
  });

  it("treats a stored System choice or an unknown value as System", () => {
    localStorage.setItem("kankyo.theme", "system");
    expect(boot()).toBeNull();

    localStorage.setItem("kankyo.theme", "purple");
    expect(boot()).toBeNull();
  });

  it("falls back to System when storage is unavailable, without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(boot()).toBeNull();
  });
});

describe("index.html", () => {
  const doc = new DOMParser().parseFromString(readFileSync(join(web, "index.html"), "utf8"), "text/html");

  it("loads the boot script in <head> as a blocking script, so the theme is set before first paint", () => {
    const script = doc.head.querySelector('script[src="/theme.js"]');
    expect(script).not.toBeNull();
    expect(script!.hasAttribute("async")).toBe(false);
    expect(script!.hasAttribute("defer")).toBe(false);
    expect(script!.getAttribute("type")).toBeNull();
  });

  it("has no inline script, so a strict CSP needs no 'unsafe-inline'", () => {
    for (const script of doc.querySelectorAll("script")) {
      expect(script.getAttribute("src"), script.outerHTML).toBeTruthy();
      expect(script.textContent?.trim()).toBe("");
    }
  });
});
