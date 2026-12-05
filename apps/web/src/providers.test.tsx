// @vitest-environment jsdom
import { ScrollArea } from "@base-ui/react/scroll-area";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { UiProviders } from "./providers";

afterEach(cleanup);

/** A Base UI part that injects a <style> element unless told not to (its docs). Kankyō never uses it. */
const Injector = () => (
  <ScrollArea.Root>
    <ScrollArea.Viewport>content</ScrollArea.Viewport>
  </ScrollArea.Root>
);
const styleElements = () => document.querySelectorAll("style").length;

describe("the app's UI providers", () => {
  it("stop Base UI from rendering <style> elements, which the CSP blocks", () => {
    render(
      <UiProviders>
        <Injector />
      </UiProviders>,
    );
    expect(styleElements()).toBe(0);
  });

  it("are what makes the difference (without them Base UI does inject one)", () => {
    render(<Injector />);
    expect(styleElements()).toBeGreaterThan(0);
  });
});
