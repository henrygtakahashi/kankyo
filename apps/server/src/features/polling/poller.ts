import { integrationFor, type Status } from "@kankyo/core";
import { unixSeconds } from "../../shared/clock.js";
import { IntegrationSessions } from "../integrations/index.js";
import { credentialFor, findInstance, listInstances, type InstancesContext } from "../instances/index.js";
import { saveSnapshot } from "./snapshots.js";

/**
 * Reads every Instance's Data points on its Integration's interval (15 s for Pi-hole), on the
 * injected clock. A successful read overwrites the Snapshot and makes the Status ok; no answer
 * makes it down, a rejected Credential auth_error. Status lives in memory and is unknown from
 * boot until the first poll. Logs carry the Instance id and Status only.
 */
export class Poller {
  readonly #ctx: InstancesContext;
  readonly #sessions = new IntegrationSessions();
  readonly #status = new Map<string, Status>();
  readonly #timers = new Map<string, () => void>();
  readonly #inFlight = new Set<Promise<void>>();
  #stopped = false;

  constructor(ctx: InstancesContext) {
    this.#ctx = ctx;
  }

  /** Polls every saved Instance now, then on its interval. */
  start(): void {
    for (const instance of listInstances(this.#ctx)) this.pollNow(instance.id);
  }

  /** Polls one Instance at once (it was just saved or changed), then keeps its interval. */
  pollNow(instanceId: string): void {
    if (this.#stopped) return;
    this.#timers.get(instanceId)?.();
    this.#timers.delete(instanceId);
    this.#track(this.#poll(instanceId));
  }

  #track(work: Promise<void>): void {
    const run = work.finally(() => this.#inFlight.delete(run));
    this.#inFlight.add(run);
  }

  statusOf(instanceId: string): Status {
    return this.#status.get(instanceId) ?? "unknown";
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
    const result = await this.#sessions.read(instanceId, {
      app: instance.app,
      url: instance.url,
      password: () => credentialFor(ctx, instanceId),
      pin: instance.certificateFingerprint,
      timeoutMs: ctx.outboundTimeoutMs,
    });
    // Deleted or shut down while the read was out: keep nothing from it.
    if (this.#stopped || !findInstance(ctx, instanceId)) return;
    if (result.status === "ok") saveSnapshot(ctx, instanceId, { values: result.values, takenAt: unixSeconds(ctx.clock) });
    const before = this.statusOf(instanceId);
    this.#status.set(instanceId, result.status);
    if (before !== result.status) ctx.logger.info("poll: status changed", { instanceId, status: result.status });
    this.#timers.set(
      instanceId,
      ctx.clock.after(integrationFor(instance.app).pollSeconds * 1000, () => this.pollNow(instanceId)),
    );
  }
}
