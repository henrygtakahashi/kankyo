// @vitest-environment jsdom
import type { InstanceStatus, InstanceView } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { InstanceList } from "./instance-list";

afterEach(cleanup);

const NOW = Date.UTC(2026, 11, 6, 12, 0, 0);
const TESTED_AT = NOW / 1000 - 3 * 86_400;

const instance = (id: string, name: string): InstanceView => ({
  id,
  app: "pihole",
  name,
  url: "https://10.0.0.2",
  actionsEnabled: false,
  certificateFingerprint: null,
  credentialSavedAt: TESTED_AT,
  lastTest: { at: TESTED_AT, result: "ok" },
});

const live = (instanceId: string, status: InstanceStatus["status"], age: number | null): InstanceStatus => ({
  instanceId,
  status,
  statusDetail: null,
  snapshotTakenAt: age === null ? null : NOW / 1000 - age,
});

/** What a screen reader gets: everything but what is hidden from it. */
function spoken(el: HTMLElement): string {
  const copy = el.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll("[aria-hidden=true]")) hidden.remove();
  return copy.textContent.replace(/\s+/g, " ").trim();
}

function show(statuses: InstanceStatus[] | undefined) {
  render(
    <InstanceList
      instances={[instance("i1", "Basement Pi-hole"), instance("i2", "Attic Pi-hole"), instance("i3", "Garage Pi-hole")]}
      statuses={statuses}
      now={NOW}
    />,
  );
  return (name: string) => within(screen.getByRole("listitem", { name }));
}

describe("the Instance list", () => {
  it("shows each Instance's live Status with the age of its data, not its last test", () => {
    const row = show([live("i1", "ok", 12), live("i2", "down", 4 * 60), live("i3", "unknown", null)]);

    expect(spoken(row("Basement Pi-hole").getByRole("group", { name: "Status" }))).toBe("ok, updated 12 seconds ago");
    expect(spoken(row("Attic Pi-hole").getByRole("group", { name: "Status" }))).toBe("down, last data 4 minutes ago");
    expect(spoken(row("Garage Pi-hole").getByRole("group", { name: "Status" }))).toBe("checking…, no data yet");
  });

  it("keeps the last connection test as a secondary fact, labelled as such", () => {
    const row = show([live("i1", "down", 4 * 60)]);
    const test = row("Basement Pi-hole").getByRole("group", { name: "Last test" });
    expect(spoken(test)).toMatch(/^Last test ok, \S/);
    expect(test.querySelector("time")?.dateTime).toBe(new Date(TESTED_AT * 1000).toISOString());
  });

  it("shows no Status for an Instance whose Status didn't load, rather than guessing one", () => {
    const row = show(undefined);
    expect(row("Basement Pi-hole").queryByRole("group", { name: "Status" })).toBeNull();
    expect(row("Basement Pi-hole").getByRole("group", { name: "Last test" })).toBeTruthy();
  });
});
