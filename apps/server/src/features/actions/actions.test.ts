import type { ActivityResponse, AuditEntry } from "@kankyo/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakePihole, type FakePihole } from "../integrations/pihole/testing/fake-pihole.js";
import { OWNER_PASSWORD, startSignedIn, type Harness } from "../../shared/testing/harness.js";
import { expectNoSecretLeaked } from "../../shared/testing/secrets.js";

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

const nowSeconds = () => Math.floor(kankyo.clock.now() / 1000);

/** Saves a Pi-hole Instance, switches its Actions on (unless told not to) and waits for its first poll. */
async function addPihole({ actions = true } = {}): Promise<string> {
  const res = await kankyo.client.api.instances.$post({
    json: { app: "pihole", url: pihole.url, password: pihole.password, name: "Basement Pi-hole" },
  });
  if (res.status !== 201) throw new Error(`expected the Instance to save, got ${res.status}`);
  const { id } = await res.json();
  if (actions) await kankyo.client.api.instances[":id"].$patch({ param: { id }, json: { actionsEnabled: true } });
  await kankyo.idle();
  return id;
}

const act = (instanceId: string, action: string, params: Record<string, unknown> = {}) =>
  kankyo.client.api.actions.$post({ json: { instanceId, action, params } });

/** What the fake Pi-hole was asked to set, in order. */
const blockingPosts = () =>
  pihole.requests.filter((r) => r.method === "POST" && r.path === "/api/dns/blocking").map((r) => JSON.parse(r.body) as unknown);

async function activity(): Promise<AuditEntry[]> {
  const res = await kankyo.client.api.activity.$get({ query: {} });
  expect(res.status).toBe(200);
  return ((await res.json()) as ActivityResponse).entries;
}

async function blockingOnBoard() {
  const body = await (await kankyo.client.api.board.$get()).json();
  const point = body.widgets[0]!.dataPoints.find((d) => d.key === "blocking_status");
  return point && "value" in point ? point.value : undefined;
}

describe("Pause blocking", () => {
  it("sends Pi-hole the minutes as seconds: 5, 15 and 30 minutes are timer 300, 900 and 1800", async () => {
    const id = await addPihole();
    const logins = () => pihole.requests.filter((r) => r.method === "POST" && r.path === "/api/auth").length;
    const before = logins();
    for (const minutes of [5, 15, 30]) {
      const res = await act(id, "pause_blocking", { duration_minutes: minutes });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ result: "ok" });
    }
    expect(blockingPosts()).toEqual([
      { blocking: false, timer: 300 },
      { blocking: false, timer: 900 },
      { blocking: false, timer: 1800 },
    ]);
    // Through the session the polls already hold: no new login.
    expect(logins()).toBe(before);
  });

  it("refuses a duration the Action doesn't declare, and sends nothing", async () => {
    const id = await addPihole();
    expect((await act(id, "pause_blocking", { duration_minutes: 7 })).status).toBe(400);
    expect((await act(id, "pause_blocking")).status).toBe(400);
    expect(blockingPosts()).toEqual([]);
  });

  it("shows on the Board at once, through an immediate re-poll; a re-pause replaces the timer", async () => {
    const id = await addPihole();
    await act(id, "pause_blocking", { duration_minutes: 30 });
    expect(await blockingOnBoard()).toEqual({ value: "paused", remainingSeconds: 1800 });
    await act(id, "pause_blocking", { duration_minutes: 5 });
    expect(await blockingOnBoard()).toEqual({ value: "paused", remainingSeconds: 300 });
  });
});

describe("Resume blocking", () => {
  it("sends blocking enabled, and the Board shows it at once", async () => {
    const id = await addPihole();
    await act(id, "pause_blocking", { duration_minutes: 15 });
    const res = await act(id, "resume_blocking");
    expect(await res.json()).toEqual({ result: "ok" });
    expect(blockingPosts().at(-1)).toEqual({ blocking: true, timer: null });
    expect(await blockingOnBoard()).toEqual({ value: "enabled" });
  });
});

describe("after an Action fails", () => {
  const statusOnBoard = async () => {
    const body = await (await kankyo.client.api.board.$get()).json();
    return body.widgets[0]!.status;
  };

  it("shows the Status as unknown (checking) while the re-poll runs, not the ok from before the failure", async () => {
    const id = await addPihole();
    expect(await statusOnBoard()).toBe("ok");
    pihole.hang();
    expect(await (await act(id, "pause_blocking", { duration_minutes: 5 })).json()).toEqual({ result: "error", error: "unreachable" });
    expect(await statusOnBoard()).toBe("unknown");
    await kankyo.idle();
    expect(await statusOnBoard()).toBe("down");
  });

  it("keeps the Status when the Instance answered and the Action itself was refused", async () => {
    const id = await addPihole();
    pihole.expireSessions();
    pihole.setPassword("a new app password");
    expect(await (await act(id, "pause_blocking", { duration_minutes: 5 })).json()).toEqual({ result: "error", error: "credential_rejected" });
    expect(await statusOnBoard()).toBe("ok");
  });
});

describe("the Audit trail", () => {
  it("records each attempt with copies of who, from where, which App and Instance, the parameters and the result", async () => {
    const id = await addPihole();
    await act(id, "pause_blocking", { duration_minutes: 15 });
    kankyo.clock.advance(60_000);
    pihole.hang();
    expect(await (await act(id, "resume_blocking")).json()).toEqual({ result: "error", error: "unreachable" });

    expect(await activity()).toEqual([
      {
        id: expect.any(Number) as number,
        at: nowSeconds(),
        username: "owner",
        device: "web",
        app: "pihole",
        instanceName: "Basement Pi-hole",
        action: "resume_blocking",
        params: {},
        result: "error",
        errorMessage: "instance unreachable",
      },
      {
        id: expect.any(Number) as number,
        at: nowSeconds() - 60,
        username: "owner",
        device: "web",
        app: "pihole",
        instanceName: "Basement Pi-hole",
        action: "pause_blocking",
        params: { duration_minutes: 15 },
        result: "ok",
        errorMessage: null,
      },
    ]);
  });

  it("refuses an Action while Actions are switched off, sends nothing, and records it as denied", async () => {
    const id = await addPihole({ actions: false });
    const res = await act(id, "pause_blocking", { duration_minutes: 5 });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "actions_disabled" });
    expect(blockingPosts()).toEqual([]);
    expect(await activity()).toMatchObject([{ action: "pause_blocking", params: { duration_minutes: 5 }, result: "denied", errorMessage: null }]);
  });

  it("records a rejected password as an error", async () => {
    const id = await addPihole();
    pihole.setPassword("changed on the Pi-hole");
    pihole.expireSessions();
    expect(await (await act(id, "pause_blocking", { duration_minutes: 5 })).json()).toEqual({ result: "error", error: "credential_rejected" });
    expect(await activity()).toMatchObject([{ result: "error", errorMessage: "password rejected" }]);
  });

  it("keeps past entries as they were when the Instance is renamed and then deleted", async () => {
    const id = await addPihole();
    await act(id, "pause_blocking", { duration_minutes: 5 });
    const before = await activity();
    await kankyo.client.api.instances[":id"].$patch({ param: { id }, json: { name: "Renamed" } });
    expect(await activity()).toEqual(before);
    await kankyo.client.api.instances[":id"].$delete({ param: { id } });
    expect(await activity()).toEqual(before);
    expect(before[0]).toMatchObject({ instanceName: "Basement Pi-hole", app: "pihole" });
  });

  it("answers 404 for an Instance or an Action that doesn't exist, without an entry", async () => {
    const id = await addPihole();
    expect((await act("no-such-instance", "pause_blocking", { duration_minutes: 5 })).status).toBe(404);
    expect((await act(id, "flush_cache")).status).toBe(404);
    expect(await activity()).toEqual([]);
  });

  it("records log out everywhere with the number of sessions ended, and never a session token or cookie", async () => {
    const other = kankyo.newBrowser();
    await other.client.api.login.$post({ json: { username: "owner", password: OWNER_PASSWORD } });
    const res = await kankyo.client.api.sessions.others.$delete();
    expect(await res.json()).toEqual({ ended: 1 });

    const entries = await activity();
    expect(entries).toEqual([
      {
        id: expect.any(Number) as number,
        at: nowSeconds(),
        username: "owner",
        device: "web",
        app: null,
        instanceName: null,
        action: "log_out_everywhere",
        params: { ended: 1 },
        result: "ok",
        errorMessage: null,
      },
    ]);
    // Every cookie value either browser ever received.
    const tokens = kankyo.responses.flatMap((r) =>
      (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]!.split("=").slice(1).join("=")).filter((v) => v.length > 0),
    );
    expect(tokens.length).toBeGreaterThan(0);
    const stored = JSON.stringify(entries);
    for (const token of tokens) expect(stored).not.toContain(token);
  });

  it("never holds the Credential or the SID, nor does the activity page or a log line, even when an Action fails", async () => {
    pihole.setPassword("the real app password 41be");
    const id = await addPihole();
    await act(id, "pause_blocking", { duration_minutes: 5 });
    pihole.expireSessions();
    await act(id, "resume_blocking");
    pihole.setPassword("changed on the Pi-hole 0c1d");
    pihole.expireSessions();
    await act(id, "pause_blocking", { duration_minutes: 30 });
    pihole.hang();
    await act(id, "resume_blocking");
    await activity();

    const sids = pihole.requests.flatMap((r) => (typeof r.headers["x-ftl-sid"] === "string" ? [r.headers["x-ftl-sid"]] : []));
    expect(sids.length).toBeGreaterThan(1);
    expectNoSecretLeaked(kankyo, ["the real app password 41be", "changed on the Pi-hole 0c1d", ...sids]);
  });
});

describe("the activity page's list", () => {
  it("comes 100 entries at a time, newest first, and says when older ones remain", async () => {
    for (let i = 0; i < 101; i++) await kankyo.client.api.sessions.others.$delete();

    const first = (await (await kankyo.client.api.activity.$get({ query: {} })).json()) as ActivityResponse;
    expect(first.entries).toHaveLength(100);
    expect(first.more).toBe(true);
    const ids = first.entries.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));

    const rest = (await (await kankyo.client.api.activity.$get({ query: { before: String(ids.at(-1)) } })).json()) as ActivityResponse;
    expect(rest.entries).toHaveLength(1);
    expect(rest.entries[0]!.id).toBeLessThan(ids.at(-1)!);
    expect(rest.more).toBe(false);
  });

  it("is empty before anything happened", async () => {
    expect(await (await kankyo.client.api.activity.$get({ query: {} })).json()).toEqual({ entries: [], more: false });
  });

  it("refuses a cursor that isn't an entry number", async () => {
    expect((await kankyo.client.api.activity.$get({ query: { before: "drop table" } })).status).toBe(400);
  });
});
