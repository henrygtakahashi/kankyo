// @vitest-environment jsdom
import type { ConnectionOutcome, InstanceView } from "@kankyo/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddInstanceForm } from "./add-instance-form";
import type { AddInstancePort } from "./port";

afterEach(cleanup);

const FINGERPRINT = Array.from({ length: 32 }, (_, i) => (i * 7).toString(16).padStart(2, "0").toUpperCase()).join(":");
const SAVED: InstanceView = {
  id: "i1",
  app: "pihole",
  name: "Pi-hole",
  url: "http://10.0.0.2",
  actionsEnabled: false,
  certificateFingerprint: null,
  credentialSavedAt: 1_800_000_000,
  lastTest: { at: 1_800_000_000, result: "ok" },
};

/** Renders the form with a test that answers `outcomes` in turn, and a create that saves. */
function setup(outcomes: ConnectionOutcome[]) {
  const port: AddInstancePort = {
    test: vi.fn<AddInstancePort["test"]>(() => Promise.resolve(outcomes.shift() ?? { outcome: "ok" as const })),
    create: vi.fn(() => Promise.resolve({ saved: SAVED })),
  };
  const onSaved = vi.fn();
  render(<AddInstanceForm port={port} onSaved={onSaved} />);
  return { port, onSaved, user: userEvent.setup() };
}

async function fill(user: ReturnType<typeof userEvent.setup>, url = "http://10.0.0.2") {
  await user.type(screen.getByRole("textbox", { name: "URL" }), url);
  await user.type(screen.getByLabelText("App password"), "the app password");
}

const save = () => screen.getByRole("button", { name: "Save Instance" });
const status = () => screen.getByRole("status");

describe("adding an Instance", () => {
  it("starts with Pi-hole chosen, the name defaulting to Pi-hole, and nothing to save before a test", () => {
    setup([]);
    expect(screen.getByRole("radio", { name: "Pi-hole" })).toHaveProperty("ariaChecked", "true");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveProperty("placeholder", "Pi-hole");
    expect(save()).toHaveProperty("disabled", true);
    expect(status().textContent).toBe("");
  });

  it("saves after a passing test, with what was tested", async () => {
    const { port, onSaved, user } = setup([{ outcome: "ok" }]);
    await fill(user);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Basement");
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    expect(await screen.findByText("Connected. The app password works.")).toBeTruthy();
    await user.click(save());
    expect(port.create).toHaveBeenCalledWith({
      app: "pihole",
      url: "http://10.0.0.2",
      password: "the app password",
      name: "Basement",
      saveAnyway: false,
    });
    expect(onSaved).toHaveBeenCalledWith(SAVED);
  });

  it("blocks saving when the app password is rejected", async () => {
    const { user } = setup([{ outcome: "credential_rejected" }]);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    expect(await screen.findByText(/rejected the app password/)).toBeTruthy();
    expect(save()).toHaveProperty("disabled", true);
  });

  it("offers Save anyway when the Instance doesn't answer", async () => {
    const { port, user } = setup([{ outcome: "unreachable" }]);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    await user.click(await screen.findByRole("button", { name: "Save anyway" }));
    expect(port.create).toHaveBeenCalledWith(expect.objectContaining({ saveAnyway: true }));
  });

  it("shows an untrusted certificate's fingerprint, and trusting it tests again with it pinned", async () => {
    const { port, user } = setup([{ outcome: "untrusted_certificate", fingerprint: FINGERPRINT }, { outcome: "ok" }]);
    await fill(user, "https://10.0.0.2");
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    expect(await screen.findByText(FINGERPRINT)).toBeTruthy();
    expect(save()).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: "Trust this certificate" }));

    expect(port.test).toHaveBeenLastCalledWith(expect.objectContaining({ trustFingerprint: FINGERPRINT }));
    expect(await screen.findByText("Connected. The app password works.")).toBeTruthy();
    await user.click(save());
    expect(port.create).toHaveBeenCalledWith(expect.objectContaining({ url: "https://10.0.0.2", trustFingerprint: FINGERPRINT }));
  });

  it("forgets the result when a field changes, so only what was tested can be saved", async () => {
    const { user } = setup([{ outcome: "ok" }]);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Test connection" }));
    await screen.findByText("Connected. The app password works.");

    await user.type(screen.getByLabelText("App password"), "x");
    expect(save()).toHaveProperty("disabled", true);
    expect(status().textContent).toBe("");
  });

  it("says when the URL isn't one it can use, without testing", async () => {
    const { port, user } = setup([]);
    await fill(user, "ftp://10.0.0.2");
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    expect(screen.getByRole("textbox", { name: "URL" }).getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/http:\/\/ or https:\/\//)).toBeTruthy();
    expect(port.test).not.toHaveBeenCalled();
  });
});
