import type { Status, StatusDetail } from "@kankyo/core";
import { IntegrationSessions, type ActionOutcome, type ReadTarget } from "../integrations/index.js";
import type { InstanceView } from "@kankyo/core";
import { credentialFor, findInstance, listInstances, type InstancesContext } from "../instances/index.js";
import { saveSnapshot } from "./snapshots.js";

/**
 * Reads every Instance's Data points on its Integration's interval (15 s for Pi-hole), from the
 * start of one read to the start of the next, on the injected clock. A successful read overwrites the Snapshot and makes the Status ok; no answer
 * makes it down, a rejected Credential auth_error. Status lives in memory and is unknown from
 * boot until the first poll. Logs carry the Instance id and Status only.
 */
export class Poller {
  readonly #ctx: InstancesContext;
  readonly #sessions = new IntegrationSessions();
  readonly #status = new Map<string, { status: Status; detail: StatusDetail | null }>();
  readonly #timers = new Map<string, () => void>();
  readonly #inFlight = new Set<Promise<void>>();
  #stopped = false;

  constructor(ctx: InstancesContext) {
    this.#ctx = ctx;
  }

  /** Polls every saved Instance now, then on its interval. */
  start(): void {
    for (const instance of listInstances(this.#ctx)) void this.pollNow(instance.id);
  }

  /** Polls one Instance at once (it was just saved or changed), then keeps its interval. */
  pollNow(instanceId: string): Promise<void> {
    if (this.#stopped) return Promise.resolve();
    this.#timers.get(instanceId)?.();
    this.#timers.delete(instanceId);
    const poll = this.#poll(instanceId);
    this.#track(poll);
    return poll;
  }

  /**
   * Runs an Action through the Instance's session (the one its polls use), then re-polls it at
   * once so the Board shows the result without waiting for the interval (spec). After an Action
   * that worked it resolves once the re-poll is done; after a failure it answers at once and the
   * re-poll runs on its own, so an unreachable Instance doesn't keep the owner waiting twice.
   * Until that re-poll answers, an unreachable Instance's Status is unknown: the ok it had
   * before is no longer known to be true.
   */
  async act(instance: InstanceView, action: string, params: Record<string, unknown>): Promise<ActionOutcome> {
    const outcome = this.#sessions.run(instance.id, this.#target(instance), action, params);
    this.#track(outcome.then(() => undefined));
    const result = await outcome;
    if (result.result === "error" && result.error === "unreachable" && findInstance(this.#ctx, instance.id))
      this.#setStatus(instance.id, "unknown", null);
    const repoll = this.pollNow(instance.id);
    if (result.result === "ok") await repoll;
    return result;
  }

  #target(instance: InstanceView): ReadTarget {
    return {
      app: instance.app,
      url: instance.url,
      password: () => credentialFor(this.#ctx, instance.id),
      pin: instance.certificateFingerprint,
      timeoutMs: this.#ctx.outboundTimeoutMs,
    };
  }

  #track(work: Promise<void>): void {
    const run = work.finally(() => this.#inFlight.delete(run));
    this.#inFlight.add(run);
  }

  #setStatus(instanceId: string, status: Status, detail: StatusDetail | null): void {
    const before = this.statusOf(instanceId);
    this.#status.set(instanceId, { status, detail });
    if (before.status !== status || before.detail !== detail)
      this.#ctx.logger.info("poll: status changed", { instanceId, status, ...(detail ? { detail } : {}) });
  }

  /** The Instance's Status, and why when there is more to say; unknown until its first poll. */
  statusOf(instanceId: string): { status: Status; detail: StatusDetail | null } {
    return this.#status.get(instanceId) ?? { status: "unknown", detail: null };
  }

  /** Stops polling an Instance that was deleted, and logs out of it in the background. */
  forget(instanceId: string): void {
    this.#timers.get(instanceId)?.();
    this.#timers.delete(instanceId);
    this.#status.delete(instanceId);
    const running = [...this.#inFlight];
    this.#track(Promise.all(running).then(() => this.#sessions.end(instanceId)));
  }

  /** Resolves once no poll is running. */
  async idle(): Promise<void> {
    while (this.#inFlight.size > 0) await Promise.all([...this.#inFlight]);
  }

  /** Shutdown: no more polls, then a logout from every Instance. */
  async stop(): Promise<void> {
    this.#stopped = true;
    for (const cancel of this.#timers.values()) cancel();
    this.#timers.clear();
    await this.idle();
    await this.#sessions.endAll();
  }

  async #poll(instanceId: string): Promise<void> {
    const ctx = this.#ctx;
    const instance = findInstance(ctx, instanceId);
    if (!instance) return;
    const startedAt = ctx.clock.now();
    const result = await this.#sessions.read(instanceId, this.#target(instance));
    // Deleted or shut down while the read was out: keep nothing from it.
    if (this.#stopped || !findInstance(ctx, instanceId)) return;
    // Timed from the read's start, the moment the next poll is counted from, so the next
    // Snapshot is never early against this one's time plus the interval.
    if (result.status === "ok") saveSnapshot(ctx, instanceId, { values: result.values, takenAt: startedAt });
    this.#setStatus(instanceId, result.status, result.status === "down" ? (result.detail ?? null) : null);
    // The next poll is due one interval after this one started, so reads keep a steady beat. A
    // read longer than the interval is never overlapped: the next one starts when it ends.
    const dueIn = Math.max(0, startedAt + ctx.integrationFor(instance.app).pollSeconds * 1000 - ctx.clock.now());
    this.#timers.set(
      instanceId,
      ctx.clock.after(dueIn, () => void this.pollNow(instanceId)),
    );
  }
}
