// @vitest-environment jsdom
import type { InstanceView } from "@kankyo/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InstanceSettings } from "./instance-settings";
import type { InstancePort } from "./port";

afterEach(cleanup);

const OLD = Array.from({ length: 32 }, () => "AA").join(":");
const NEW = Array.from({ length: 32 }, () => "BB").join(":");
const SAVED_AT = 1_800_000_000;

const instance = (over: Partial<InstanceView> = {}): InstanceView => ({
  id: "i1",
  app: "pihole",
  name: "Basement Pi-hole",
  url: "https://10.0.0.2",
  actionsEnabled: false,
  certificateFingerprint: OLD,
  credentialSavedAt: SAVED_AT,
  lastTest: { at: SAVED_AT, result: "ok" },
  ...over,
});

function setup(port: Partial<InstancePort> = {}, start = instance(), reviewCertificate = false) {
  const full: InstancePort = {
    retest: vi.fn(() => Promise.resolve({ outcome: { outcome: "ok" as const }, instance: start })),
    replaceCredential: vi.fn(() => Promise.resolve({ saved: start })),
    trustCertificate: vi.fn(() => Promise.resolve({ outcome: { outcome: "ok" as const }, instance: start })),
    update: vi.fn((patch: { name?: string; actionsEnabled?: boolean }) => Promise.resolve({ ...start, ...patch })),
    remove: vi.fn(() => Promise.resolve(true)),
    ...port,
  };
  const onDeleted = vi.fn();
  render(<InstanceSettings instance={start} port={full} onDeleted={onDeleted} reviewCertificate={reviewCertificate} />);
  return { port: full, onDeleted, user: userEvent.setup() };
}

describe("an Instance's page, its live Status", () => {
  const NOW = (SAVED_AT + 600) * 1000;
  const spoken = (el: HTMLElement) => {
    const copy = el.cloneNode(true) as HTMLElement;
    for (const hidden of copy.querySelectorAll("[aria-hidden=true]")) hidden.remove();
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  it("shows the live Status and its data's age beside the name, with the connection test labelled as the last one", () => {
    const start = instance();
    render(
      <InstanceSettings
        instance={start}
        live={{ instanceId: "i1", status: "auth_error", statusDetail: null, snapshotTakenAt: (SAVED_AT + 360) * 1000 }}
        now={NOW}
        port={{} as InstancePort}
        onDeleted={vi.fn()}
      />,
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("heading", { level: 1, name: "Basement Pi-hole" })).toBeTruthy();
    expect(spoken(within(header).getByRole("group", { name: "Status" }))).toBe("invalid password, last data 4 minutes ago");
    expect(within(screen.getByRole("region", { name: "Connection" })).getByText("Last test")).toBeTruthy();
  });
});

describe("arriving at an Instance's page from the Board's \"Allow Actions\"", () => {
  afterEach(() => history.replaceState(null, "", "/"));

  it("puts keyboard focus on the Allow Actions switch", () => {
    history.replaceState(null, "", "/instances/i1#actions");
    setup();
    expect(document.activeElement).toBe(screen.getByRole("switch", { name: "Allow Actions" }));
  });

  it("leaves focus alone otherwise", () => {
    setup();
    expect(document.activeElement).toBe(document.body);
  });
});

describe("an Instance's page", () => {
  it("shows only when the password was saved and the last test, never the password", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Basement Pi-hole" })).toBeTruthy();
    const saved = screen.getByText("Password saved on").parentElement!.querySelector("time")!;
    expect(saved.dateTime).toBe(new Date(SAVED_AT * 1000).toISOString());
    expect(within(screen.getByRole("region", { name: "Connection" })).getByText("ok")).toBeTruthy();
    expect(screen.getByLabelText("New app password")).toHaveProperty("value", "");
  });

  it("tests again with the saved Credential and shows the new result", async () => {
    const { port, user } = setup({
      retest: vi.fn(() =>
        Promise.resolve({
          outcome: { outcome: "credential_rejected" as const },
          instance: instance({ lastTest: { at: SAVED_AT + 60, result: "credential_rejected" } }),
        }),
      ),
    });
    await user.click(screen.getByRole("button", { name: "Test again" }));
    expect(port.retest).toHaveBeenCalled();
    expect(await screen.findByText(/rejected the app password/)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Connection" })).getByText("password rejected")).toBeTruthy();
  });

  it("shows a changed certificate's fingerprint and trusts the new one on request", async () => {
    const { port, user } = setup({
      retest: vi.fn(() =>
        Promise.resolve({
          outcome: { outcome: "certificate_changed" as const, fingerprint: NEW },
          instance: instance({ lastTest: { at: SAVED_AT + 60, result: "certificate_changed" } }),
        }),
      ),
      trustCertificate: vi.fn(() =>
        Promise.resolve({ outcome: { outcome: "ok" as const }, instance: instance({ certificateFingerprint: NEW }) }),
      ),
    });
    await user.click(screen.getByRole("button", { name: "Test again" }));
    expect(await screen.findByText(NEW)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Trust this certificate" }));
    expect(port.trustCertificate).toHaveBeenCalledWith(NEW);
    expect(await screen.findByText("Connected. The app password works.")).toBeTruthy();
  });

  it("replaces the Credential with one that works, and offers Replace anyway when unreachable", async () => {
    const replaceCredential = vi
      .fn<InstancePort["replaceCredential"]>()
      .mockResolvedValueOnce({ refused: { outcome: "credential_rejected" } })
      .mockResolvedValueOnce({ refused: { outcome: "unreachable" } })
      .mockResolvedValueOnce({ saved: instance({ credentialSavedAt: SAVED_AT + 86_400 }) });
    const { user } = setup({ replaceCredential });
    const field = screen.getByLabelText("New app password");

    await user.type(field, "wrong");
    await user.click(screen.getByRole("button", { name: "Replace password" }));
    expect(replaceCredential).toHaveBeenLastCalledWith("wrong", false);
    expect(await screen.findByText(/rejected the app password/)).toBeTruthy();

    await user.clear(field);
    await user.type(field, "new app password");
    await user.click(screen.getByRole("button", { name: "Replace password" }));
    await user.click(await screen.findByRole("button", { name: "Replace anyway" }));
    expect(replaceCredential).toHaveBeenLastCalledWith("new app password", true);

    expect(await screen.findByText("App password replaced.")).toBeTruthy();
    expect(field).toHaveProperty("value", "");
  });

  it("renames it", async () => {
    const { port, user } = setup();
    const name = screen.getByRole("textbox", { name: "Name" });
    await user.clear(name);
    await user.type(name, "DNS");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    expect(port.update).toHaveBeenCalledWith({ name: "DNS" });
    expect(await screen.findByRole("heading", { level: 1, name: "DNS" })).toBeTruthy();
  });

  it("has Actions off by default, and switches them on and off", async () => {
    const { port, user } = setup();
    const toggle = screen.getByRole("switch", { name: "Allow Actions" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    await user.click(toggle);
    expect(port.update).toHaveBeenLastCalledWith({ actionsEnabled: true });
    expect(await screen.findByText("Actions are allowed.")).toBeTruthy();
    expect(toggle.getAttribute("aria-checked")).toBe("true");

    await user.click(toggle);
    expect(port.update).toHaveBeenLastCalledWith({ actionsEnabled: false });
  });

  it("deletes it only after confirming in a dialog", async () => {
    const { port, onDeleted, user } = setup();
    await user.click(screen.getByRole("button", { name: "Delete Instance" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Basement Pi-hole?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(port.remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete Instance" }));
    const again = await screen.findByRole("alertdialog");
    await user.click(within(again).getByRole("button", { name: "Delete Instance" }));
    expect(port.remove).toHaveBeenCalledTimes(1);
    expect(onDeleted).toHaveBeenCalled();
  });
});

describe("arriving from the Board to review a changed certificate", () => {
  it("tests at once and shows the trusted and the new fingerprint side by side, trusting nothing by itself", async () => {
    const changed = vi.fn(() =>
      Promise.resolve({
        outcome: { outcome: "certificate_changed" as const, fingerprint: NEW },
        instance: instance({ lastTest: { at: SAVED_AT + 60, result: "certificate_changed" } }),
      }),
    );
    const { port } = setup({ retest: changed }, instance(), true);

    expect(await screen.findByText("The certificate is not the one you trusted. Trust the new one only if you replaced it yourself.")).toBeTruthy();
    expect(changed).toHaveBeenCalledTimes(1);
    const comparison = screen.getByRole("group", { name: "Certificates" });
    expect(within(comparison).getAllByRole("term").map((t) => t.textContent)).toEqual(["Trusted", "Presented now"]);
    expect(within(comparison).getAllByRole("definition").map((d) => d.textContent)).toEqual([OLD, NEW]);
    expect(port.trustCertificate).not.toHaveBeenCalled();
  });

  it("doesn't test by itself on an ordinary visit", () => {
    const { port } = setup();
    expect(port.retest).not.toHaveBeenCalled();
  });
});

describe("a Host Instance's page", () => {
  const host = () => instance({ app: "host", name: "server", url: "http://172.20.0.1:9100", certificateFingerprint: null });

  it("has no Actions switch and no Actions hint: Host declares no Actions", () => {
    setup({}, host());
    expect(screen.queryByRole("switch", { name: "Allow Actions" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Actions" })).toBeNull();
    expect(screen.queryByText(/Lets the Board change this Instance/)).toBeNull();
  });

  it("speaks of its password, not an app password", () => {
    setup({}, host());
    expect(screen.getByRole("region", { name: "Replace the password" })).toBeTruthy();
    expect(screen.getByLabelText("New password")).toBeTruthy();
    expect(screen.queryByText(/app password/)).toBeNull();
  });
});
