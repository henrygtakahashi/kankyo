// @vitest-environment jsdom
import type { ActivityResponse, AuditEntry } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivityList } from "./activity-list";

afterEach(cleanup);

const NOW = Date.UTC(2026, 11, 5, 13, 2, 0);
const NOW_S = NOW / 1000;

let nextId = 1;
const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  id: nextId++,
  at: NOW_S - 60,
  username: "owner",
  device: "web",
  app: "pihole",
  instanceName: "Basement Pi-hole",
  action: "pause_blocking",
  params: { duration_minutes: 15 },
  result: "ok",
  errorMessage: null,
  ...over,
});

function show(page: ActivityResponse, loadMore = vi.fn<(before: number) => Promise<ActivityResponse | "failed">>()) {
  render(<ActivityList initial={page} now={NOW} loadMore={loadMore} />);
  return { loadMore, user: userEvent.setup() };
}

const rows = () => within(screen.getByRole("list", { name: "Audit entries" })).getAllByRole("listitem");

describe("the activity list", () => {
  it("says so when nothing has happened yet", () => {
    show({ entries: [], more: false });
    expect(screen.getByText("No activity yet")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows each entry as a row: result in words, the Action with its parameter, the Instance and App, who and from where", () => {
    show({ entries: [entry()], more: false });
    const [row] = rows();
    const r = within(row!);
    expect(r.getByText("ok")).toBeTruthy();
    expect(r.getByText("Pause blocking · 15 min")).toBeTruthy();
    expect(r.getByText("Basement Pi-hole · Pi-hole")).toBeTruthy();
    expect(r.getByText("owner · web")).toBeTruthy();
    expect(row!.getAttribute("data-result")).toBe("ok");
  });

  it("names each row by what happened, how it ended and when", () => {
    show({ entries: [entry({ result: "error", action: "resume_blocking", params: {}, errorMessage: "instance unreachable" })], more: false });
    expect(screen.getByRole("listitem", { name: /^Resume blocking error \d{2}:\d{2}$/ })).toBeTruthy();
  });

  it("gives a failed Action's reason in words", () => {
    show({ entries: [entry({ result: "error", action: "resume_blocking", params: {}, errorMessage: "instance unreachable" })], more: false });
    const r = within(rows()[0]!);
    expect(r.getByText("error")).toBeTruthy();
    expect(r.getByText("Resume blocking")).toBeTruthy();
    expect(r.getByText("instance unreachable")).toBeTruthy();
  });

  it("says why a request was refused", () => {
    show({ entries: [entry({ result: "denied" })], more: false });
    const r = within(rows()[0]!);
    expect(r.getByText("denied")).toBeTruthy();
    expect(r.getByText("Actions were switched off")).toBeTruthy();
  });

  it("shows an account event without an Instance", () => {
    show({ entries: [entry({ app: null, instanceName: null, action: "log_out_everywhere", params: { ended: 1 } })], more: false });
    const r = within(rows()[0]!);
    expect(r.getByText("Log out everywhere · 1 other session")).toBeTruthy();
    expect(r.queryByText(/Pi-hole/)).toBeNull();
  });

  it("still reads correctly once the Instance is gone: the name and App are the copies kept with the entry", () => {
    show({ entries: [entry({ instanceName: "A Pi-hole since deleted" })], more: false });
    const r = within(rows()[0]!);
    expect(r.getByText("A Pi-hole since deleted · Pi-hole")).toBeTruthy();
    expect(r.queryByRole("link")).toBeNull();
  });

  it("shows only the time for today's entries, and the date too for older ones", () => {
    const today = entry({ at: NOW_S - 60 });
    const older = entry({ at: NOW_S - 3 * 86_400 });
    show({ entries: [today, older], more: false });
    const [first, second] = rows().map((row) => row.querySelector("time")!);
    expect(first!.textContent).toMatch(/^\d{2}:\d{2}$/);
    expect(second!.textContent).not.toMatch(/^\d{2}:\d{2}$/);
    expect(second!.textContent).toMatch(/\d{2}:\d{2}$/);
    expect(second!.dateTime).toBe(new Date(older.at * 1000).toISOString());
  });

  it("loads older entries on request, after the last one shown, until none remain", async () => {
    const first = Array.from({ length: 3 }, () => entry());
    const older = entry({ action: "resume_blocking", params: {} });
    const { loadMore, user } = show({ entries: first, more: true });
    loadMore.mockResolvedValueOnce({ entries: [older], more: false });

    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(loadMore).toHaveBeenCalledWith(first.at(-1)!.id);
    expect(await screen.findByText("Resume blocking")).toBeTruthy();
    expect(rows()).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("says so when older entries couldn't be loaded, and keeps Show more", async () => {
    const { loadMore, user } = show({ entries: [entry()], more: true });
    loadMore.mockResolvedValueOnce("failed");
    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Kankyō didn't answer. Try again.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show more" })).toBeTruthy();
  });
});
