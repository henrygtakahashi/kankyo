import { readFileSync } from "node:fs";
import type { BoardResponse, BoardWidget, InstanceView } from "@kankyo/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { startSignedIn, type Harness } from "../../shared/testing/harness.js";
import { expectNoSecretLeaked } from "../../shared/testing/secrets.js";

/** What the owner's Pi-hole answered when the fixtures were recorded: the independent truth. */
const recorded = (name: string) =>
  (JSON.parse(readFileSync(new URL(`../integrations/pihole/testing/fixtures/${name}.json`, import.meta.url), "utf8")) as {
    body: { queries: { total: number; percent_blocked: number } };
  }).body;

const POLL_MS = 15_000;

let kankyo: Harness;
let pihole: FakePihole;
beforeEach(async () => {
  kankyo = await startSignedIn();
  pihole = await startFakePihole();
});
afterEach(async () => {
  await kankyo.close();
  await pihole.close();
});

async function addPihole(): Promise<InstanceView> {
  const res = await kankyo.client.api.instances.$post({
    json: { app: "pihole", url: pihole.url, password: pihole.password, name: "Basement Pi-hole" },
  });
  if (res.status !== 201) throw new Error(`expected the Instance to save, got ${res.status}`);
  const instance = await res.json();
  await kankyo.idle();
  return instance;
}

async function board(): Promise<BoardResponse> {
  const res = await kankyo.client.api.board.$get();
  expect(res.status).toBe(200);
  return await res.json();
}

const valueOf = (widget: BoardWidget, key: string) => {
  const found = widget.dataPoints.find((d) => d.key === key);
  return found && "value" in found ? found.value : undefined;
};
const logins = () => pihole.requests.filter((r) => r.method === "POST" && r.path === "/api/auth").length;
const sidsUsed = () => [...new Set(pihole.requests.filter((r) => r.method === "GET").map((r) => r.headers["x-ftl-sid"]))];

describe("the Default Widget", () => {
  it("is placed on the Board when an Instance is saved, showing the three Data points read from the Pi-hole", async () => {
    const instance = await addPihole();
    const summary = recorded("stats-summary");

    const { widgets } = await board();
    expect(widgets).toEqual([
      {
        id: expect.any(String) as string,
        title: "DNS",
        placement: { x: 0, y: 0, w: 4, h: 2 },
        instance: { id: instance.id, name: "Basement Pi-hole", app: "pihole", actionsEnabled: false },
        status: "ok",
        statusDetail: null,
        pollSeconds: 15,
        snapshotTakenAt: Math.floor(kankyo.clock.now() / 1000),
        dataPoints: [
          { key: "blocking_status", label: "Blocking", kind: "status", display: "status_badge", value: { value: "enabled" } },
          { key: "queries_total", label: "Total queries, 24 h", kind: "count", display: "number", value: summary.queries.total },
          {
            key: "percent_blocked",
            label: "Blocked, 24 h",
            kind: "percent",
            unit: "%",
            display: "number",
            value: summary.queries.percent_blocked,
          },
        ],
        actions: [
          { key: "pause_blocking", label: "Pause blocking", risk: "safe" },
          { key: "resume_blocking", label: "Resume blocking", risk: "safe" },
        ],
      },
    ]);
  });

  it("updates on the next poll", async () => {
    await addPihole();
    pihole.setSummary({ total: 51_234, percentBlocked: 17.25 });
    pihole.setBlocking({ blocking: "disabled", timer: 300 });

    await kankyo.tick(POLL_MS);
    const [widget] = (await board()).widgets;
    expect(valueOf(widget!, "queries_total")).toBe(51_234);
    expect(valueOf(widget!, "percent_blocked")).toBe(17.25);
    expect(valueOf(widget!, "blocking_status")).toEqual({ value: "paused", remainingSeconds: 300 });
    expect(widget!.snapshotTakenAt).toBe(Math.floor(kankyo.clock.now() / 1000));

    pihole.setBlocking({ blocking: "disabled", timer: null });
    await kankyo.tick(POLL_MS);
    expect(valueOf((await board()).widgets[0]!, "blocking_status")).toEqual({ value: "disabled" });
  });

  it("goes with its Instance, Snapshot included", async () => {
    const { id } = await addPihole();
    const deleted = await kankyo.client.api.instances[":id"].$delete({ param: { id } });
    expect(deleted.status).toBe(204);
    expect((await board()).widgets).toEqual([]);

    kankyo.restart();
    const browser = kankyo.newBrowser();
    await browser.client.api.login.$post({ json: { username: "owner", password: "correct horse battery staple" } });
    expect(await (await browser.client.api.board.$get()).json()).toMatchObject({ widgets: [] });
  });
});

describe("the Pi-hole session", () => {
  it("is one login reused by every poll", async () => {
    await addPihole();
    const after = logins();
    for (let i = 0; i < 3; i++) await kankyo.tick(POLL_MS);

    expect(logins()).toBe(after);
    // The connection test's own session is gone; every read used the poller's one SID.
    expect(sidsUsed()).toHaveLength(1);
    expect(pihole.openSessions()).toEqual(sidsUsed());
  });

  it("logs in again exactly once when the SID has expired, and the next read uses the new SID", async () => {
    await addPihole();
    const [first] = sidsUsed();
    const before = logins();

    pihole.expireSessions();
    await kankyo.tick(POLL_MS);

    expect(logins()).toBe(before + 1);
    const [, second] = sidsUsed();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
    const reads = pihole.requests.filter((r) => r.method === "GET");
    expect(reads.at(-1)!.headers["x-ftl-sid"]).toBe(second);
    expect((await board()).widgets[0]!.status).toBe("ok");
  });

  it("is logged out when Kankyō shuts down", async () => {
    await addPihole();
    const [sid] = sidsUsed();
    await kankyo.close();

    const logouts = pihole.requests.filter((r) => r.method === "DELETE" && r.path === "/api/auth");
    expect(logouts.at(-1)!.headers["x-ftl-sid"]).toBe(sid);
    expect(pihole.openSessions()).toEqual([]);
  });

  it("never shows its SID or the password in a response, a log line or an error", async () => {
    await addPihole();
    pihole.expireSessions();
    await kankyo.tick(POLL_MS);
    await board();

    const sids = pihole.requests.flatMap((r) => [r.headers["x-ftl-sid"]].filter((s): s is string => typeof s === "string"));
    expect(sids.length).toBeGreaterThan(0);
    expectNoSecretLeaked(kankyo, [pihole.password, ...sids]);
  });
});
