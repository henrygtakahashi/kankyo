import type { Clock } from "../../shared/clock.js";

/**
 * Failed logins per client address, in memory (spec: login rate limiting). After LIMIT failures
 * within WINDOW, the address is refused until the oldest of them leaves the window. Ten tries
 * per quarter hour leaves room for typos and makes guessing a strong password hopeless; ADR-0004
 * rules out lockouts tuned for internet-scale attacks.
 */
export const LOGIN_FAILURE_LIMIT = 10;
export const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_TRACKED_ADDRESSES = 10_000;

export class LoginLimiter {
  readonly #failures = new Map<string, number[]>();
  constructor(private readonly clock: Clock) {}

  /** Seconds until this address may try again, or 0 if it may try now. */
  retryAfter(address: string): number {
    const recent = this.#recent(address);
    if (recent.length < LOGIN_FAILURE_LIMIT) return 0;
    const freeAt = recent[recent.length - LOGIN_FAILURE_LIMIT]! + LOGIN_WINDOW_MS;
    return Math.max(1, Math.ceil((freeAt - this.clock.now()) / 1000));
  }

  recordFailure(address: string): void {
    if (this.#failures.size >= MAX_TRACKED_ADDRESSES) this.#prune();
    this.#failures.set(address, [...this.#recent(address), this.clock.now()]);
  }

  #recent(address: string): number[] {
    const since = this.clock.now() - LOGIN_WINDOW_MS;
    return (this.#failures.get(address) ?? []).filter((t) => t > since);
  }

  #prune(): void {
    for (const address of this.#failures.keys()) {
      if (this.#recent(address).length === 0) this.#failures.delete(address);
    }
  }
}
