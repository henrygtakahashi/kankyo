// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { LogOutEverywhere, type EndOtherSessions } from "./log-out-everywhere";

afterEach(cleanup);

const button = () => screen.getByRole("button", { name: "Log out everywhere" });
const status = () => screen.getByRole("status");

async function clickWith(endOthers: EndOtherSessions) {
  render(<LogOutEverywhere endOthers={endOthers} />);
  await userEvent.setup().click(button());
}

describe("Log out everywhere", () => {
  it("has a polite live region that is already there, and empty, before anything happens", () => {
    render(<LogOutEverywhere endOthers={() => Promise.resolve(0)} />);
    expect(status()).toHaveProperty("textContent", "");
    expect(status().getAttribute("aria-live")).toBe("polite");
  });

  it("acts on one click and reports how many other sessions it ended, in words", async () => {
    await clickWith(() => Promise.resolve(2));
    expect(await screen.findByText("Logged out 2 other sessions.")).toBe(status());
  });

  it("uses the singular for one session", async () => {
    await clickWith(() => Promise.resolve(1));
    expect(status().textContent).toBe("Logged out 1 other session.");
  });

  it("says so when there were no other sessions", async () => {
    await clickWith(() => Promise.resolve(0));
    expect(status().textContent).toBe("No other sessions.");
  });

  it("names the failure and the recovery when it couldn't be done", async () => {
    await clickWith(() => Promise.resolve("failed" as const));
    expect(status().textContent).toBe("Couldn’t log out the other sessions. Try again.");
  });

  it("can't be pressed twice while it runs", async () => {
    let finish!: (n: number) => void;
    render(<LogOutEverywhere endOthers={() => new Promise<number>((r) => (finish = r))} />);
    await userEvent.setup().click(button());
    expect(button().getAttribute("aria-disabled") ?? String((button() as HTMLButtonElement).disabled)).toBe("true");
    finish(3);
    expect(await screen.findByText("Logged out 3 other sessions.")).toBeTruthy();
    expect((button() as HTMLButtonElement).disabled).toBe(false);
  });
});
