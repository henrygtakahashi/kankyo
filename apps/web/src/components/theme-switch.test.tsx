// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeSwitch } from "./theme-switch";

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

const theme = () => document.documentElement.getAttribute("data-theme");

/** Whether the radio with this name is the checked one, as assistive technology sees it. */
const checked = (name: string) => screen.queryByRole("radio", { name, checked: true }) !== null;

describe("the theme switch", () => {
  it("is a group named Theme with System, Light and Dark, on System for a device that never chose", () => {
    render(<ThemeSwitch />);

    const group = screen.getByRole("radiogroup", { name: "Theme" });
    expect(group).toBeTruthy();
    expect(checked("System")).toBe(true);
    expect(checked("Light")).toBe(false);
    expect(checked("Dark")).toBe(false);
    expect(theme()).toBeNull();
  });

  it("applies a choice at once and keeps it on this device only", async () => {
    const user = userEvent.setup();
    render(<ThemeSwitch />);

    await user.click(screen.getByRole("radio", { name: "Dark" }));

    expect(checked("Dark")).toBe(true);
    expect(theme()).toBe("dark");
    expect(localStorage.getItem("kankyo.theme")).toBe("dark");
    expect(document.cookie).toBe("");
  });

  it("goes back to following the device when System is chosen", async () => {
    const user = userEvent.setup();
    localStorage.setItem("kankyo.theme", "light");
    document.documentElement.setAttribute("data-theme", "light");
    render(<ThemeSwitch />);

    expect(checked("Light")).toBe(true);
    await user.click(screen.getByRole("radio", { name: "System" }));

    expect(theme()).toBeNull();
    expect(localStorage.getItem("kankyo.theme")).toBeNull();
  });

  it("is operable from the keyboard: Tab reaches the current choice, arrows change it", async () => {
    const user = userEvent.setup();
    render(<ThemeSwitch />);

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "System" }));
    // Hold the arrow the way a person does: the radio group moves focus on the next tick, then checks.
    await user.keyboard("{ArrowRight>}");
    await waitFor(() => expect(checked("Light")).toBe(true));
    await user.keyboard("{/ArrowRight}");

    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Light" }));
    expect(theme()).toBe("light");
  });

  it("follows a choice made in another tab on this device", () => {
    render(<ThemeSwitch />);

    act(() => {
      localStorage.setItem("kankyo.theme", "dark");
      window.dispatchEvent(new StorageEvent("storage", { key: "kankyo.theme", newValue: "dark" }));
    });

    expect(checked("Dark")).toBe(true);
    expect(theme()).toBe("dark");
  });
});
