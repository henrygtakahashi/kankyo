import { PIHOLE, type BoardResponse, type BoardWidget, type IntegrationDeclaration } from "@kankyo/core";
import { z } from "zod";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { OWNER_PASSWORD, startSignedIn, type Harness, type KankyoOptions } from "../../shared/testing/harness.js";

const POLL_MS = 15_000;

let kankyo: Harness;
let pihole: FakePihole;
afterEach(async () => {
  await kankyo.close();
  await pihole.close();
});

async function start(options: KankyoOptions = {}, tls = false) {
  kankyo = await startSignedIn(options);
  pihole = await startFakePihole({ tls });
}

async function addPihole(): Promise<string> {
  const res = await kankyo.client.api.instances.$post({
    json: {
      app: "pihole",
      url: pihole.url,
      password: pihole.password,
      name: "Basement Pi-hole",
      ...(pihole.url.startsWith("https") ? { trustFingerprint: pihole.fingerprint() } : {}),
    },
  });
  if (res.status !== 201) throw new Error(`expected the Instance to save, got ${res.status}`);
  const { id } = await res.json();
  await kankyo.idle();
  return id;
}

async function widget(client = kankyo.client): Promise<BoardWidget> {
  const res = await client.api.board.$get();
  expect(res.status).toBe(200);
  const body: BoardResponse = await res.json();
  expect(body.widgets).toHaveLength(1);
  return body.widgets[0]!;
}

const nowSeconds = () => Math.floor(kankyo.clock.now() / 1000);
const valuesOf = (w: BoardWidget) => w.dataPoints.map((d) => ("placeholder" in d ? d : d.value));

describe("an Instance that stops answering", () => {
  beforeEach(() => start());

  it("is down, and keeps its last Snapshot with the time it was taken, so its age shows", async () => {
    await addPihole();
    const good = await widget();
    const takenAt = good.snapshotTakenAt;
    expect(takenAt).toBe(nowSeconds());

    pihole.hang();
    await kankyo.tick(POLL_MS);
    // Each poll waits out the timeout in real time, so time moves on in one step.
    await kankyo.tick(225_000);

    const down = await widget();
    expect(down.status).toBe("down");
    expect(down.statusDetail).toBeNull();
    expect(down.snapshotTakenAt).toBe(takenAt);
    // Four minutes on, the last values are still there.
    expect(nowSeconds() - takenAt!).toBe(240);
    expect(valuesOf(down)).toEqual(valuesOf(good));
  });
});

describe("an Instance whose app password was changed on the Pi-hole", () => {
  beforeEach(() => start());

  it("is auth_error, with its last Snapshot kept", async () => {
    await addPihole();
    const good = await widget();

    pihole.setPassword("changed on the Pi-hole");
    pihole.expireSessions();
    await kankyo.tick(POLL_MS);

    const rejected = await widget();
    expect(rejected.status).toBe("auth_error");
    expect(rejected.snapshotTakenAt).toBe(good.snapshotTakenAt);
    expect(valuesOf(rejected)).toEqual(valuesOf(good));
  });
});

describe("an Instance whose pinned certificate changed", () => {
  beforeEach(() => start({}, true));

  it("is down for a changed certificate, and nothing is sent to the new one", async () => {
    await addPihole();
    pihole.rotateCertificate();
    const sent = pihole.requests.length;
    await kankyo.tick(POLL_MS);

    const changed = await widget();
    expect(changed.status).toBe("down");
    expect(changed.statusDetail).toBe("certificate_changed");
    expect(changed.snapshotTakenAt).not.toBeNull();
    expect(pihole.requests.length).toBe(sent);
  });
});

describe("after a restart", () => {
  beforeEach(() => start());

  it("shows the saved Snapshot with its real age, and Status unknown until the first poll finishes", async () => {
    await addPihole();
    const before = await widget();
    kankyo.clock.advance(60_000);

    // The Pi-hole answers slowly, so the first poll after the restart is still out.
    pihole.hang();
    kankyo.restart();
    const browser = kankyo.newBrowser();
    await browser.client.api.login.$post({ json: { username: "owner", password: OWNER_PASSWORD } });

    const checking = await widget(browser.client);
    expect(checking.status).toBe("unknown");
    expect(checking.snapshotTakenAt).toBe(before.snapshotTakenAt);
    expect(valuesOf(checking)).toEqual(valuesOf(before));

    await kankyo.idle();
    expect((await widget(browser.client)).status).toBe("down");
  });
});

/** The Pi-hole Integration as an older Kankyō declared it, with one more Data point and Action. */
const OLDER: IntegrationDeclaration = {
  ...PIHOLE,
  dataPoints: [...PIHOLE.dataPoints, { key: "upstream_latency", label: "Upstream latency", kind: "duration", unit: "ms" }],
  actions: [...PIHOLE.actions, { key: "flush_cache", label: "Flush cache", risk: "safe", parameters: z.object({}) }],
  defaultWidget: {
    ...PIHOLE.defaultWidget,
    dataPoints: [...PIHOLE.defaultWidget.dataPoints, { key: "upstream_latency", display: "number" }],
    actions: [...PIHOLE.defaultWidget.actions, "flush_cache"],
  },
};

describe("a Widget saved by an older Kankyō, after an update dropped a Data point and an Action", () => {
  beforeEach(async () => {
    await start({ integrationFor: () => OLDER });
    await addPihole();
    // The update: same database, today's declaration.
    kankyo.restart({});
    await kankyo.idle();
  });

  it("still loads, with both stale entries as placeholders next to the valid items", async () => {
    const w = await widget();
    expect(w.status).toBe("ok");
    expect(w.dataPoints.map((d) => d.key)).toEqual(["blocking_status", "queries_total", "percent_blocked", "upstream_latency"]);
    expect(w.dataPoints[3]).toEqual({ key: "upstream_latency", position: 3, placeholder: true });
    expect(w.actions).toEqual([
      { key: "pause_blocking", label: "Pause blocking", risk: "safe" },
      { key: "resume_blocking", label: "Resume blocking", risk: "safe" },
      { key: "flush_cache", position: 2, placeholder: true },
    ]);
  });

  it("removes a placeholder on request, and only a placeholder", async () => {
    const { id } = await widget();
    const entries = kankyo.client.api.board.widgets[":id"];

    const dataPoint = await entries["data-points"][":position"].$delete({ param: { id, position: "3" } });
    expect(dataPoint.status).toBe(204);
    const action = await entries.actions[":position"].$delete({ param: { id, position: "2" } });
    expect(action.status).toBe(204);

    const w = await widget();
    expect(w.dataPoints.map((d) => d.key)).toEqual(["blocking_status", "queries_total", "percent_blocked"]);
    expect(w.actions.map((a) => a.key)).toEqual(["pause_blocking", "resume_blocking"]);

    // A declared entry isn't a placeholder: it stays (the Widget editor comes later).
    const declared = await entries["data-points"][":position"].$delete({ param: { id, position: "0" } });
    expect(declared.status).toBe(409);
    const missing = await entries.actions[":position"].$delete({ param: { id, position: "9" } });
    expect(missing.status).toBe(404);
    expect((await widget()).dataPoints).toHaveLength(3);
  });
});
