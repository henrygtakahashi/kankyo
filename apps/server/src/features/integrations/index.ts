/** Integrations: Kankyō's built-in support for each App. Its public entry point. */
import type { AppKey, ConnectionOutcome } from "@kankyo/core";
import { testHostConnection } from "./host/connection-test.js";
import { HostSession } from "./host/session.js";
import { testPiholeConnection, type ConnectionTarget } from "./pihole/connection-test.js";
import { PiholeSession } from "./pihole/session.js";
import type { ActionOutcome, IntegrationSession, ReadResult } from "./session.js";

export type { ConnectionTarget } from "./pihole/connection-test.js";

const connectionTests: Record<AppKey, (target: ConnectionTarget) => Promise<ConnectionOutcome>> = {
  pihole: testPiholeConnection,
  host: testHostConnection,
};

/** Tests the connection to an Instance of the given App with the given Credential. */
export function testConnection(app: AppKey, target: ConnectionTarget): Promise<ConnectionOutcome> {
  return connectionTests[app](target);
}

export type { ActionOutcome, ReadResult } from "./session.js";

/** Where an Instance is and how to log in to it, for a read. */
export interface ReadTarget {
  app: AppKey;
  url: string;
  /** Asked for only when a login is needed. */
  password: () => string;
  pin: string | null;
  timeoutMs: number;
}

const newSession: Record<AppKey, () => IntegrationSession> = { pihole: () => new PiholeSession(), host: () => new HostSession() };

/**
 * The live sessions Kankyō holds with Instances, one per Instance, kept between reads so polls
 * reuse one login. Ended when an Instance is deleted and when Kankyō shuts down.
 */
export class IntegrationSessions {
  #sessions = new Map<string, IntegrationSession>();

  /** Reads an Instance's Data points through its session. */
  read(instanceId: string, target: ReadTarget): Promise<ReadResult> {
    return this.#session(instanceId, target).read(target);
  }

  /** Runs an Action on an Instance through the same session; its parameters are already validated. */
  run(instanceId: string, target: ReadTarget, action: string, params: Record<string, unknown>): Promise<ActionOutcome> {
    return this.#session(instanceId, target).run(target, action, params);
  }

  #session(instanceId: string, target: ReadTarget): IntegrationSession {
    let session = this.#sessions.get(instanceId);
    if (!session) {
      session = newSession[target.app]();
      this.#sessions.set(instanceId, session);
    }
    return session;
  }

  /** Logs out of one Instance and forgets its session. */
  async end(instanceId: string): Promise<void> {
    const session = this.#sessions.get(instanceId);
    this.#sessions.delete(instanceId);
    await session?.logout();
  }

  /** Logs out of every Instance (shutdown). */
  async endAll(): Promise<void> {
    await Promise.all([...this.#sessions.keys()].map((id) => this.end(id)));
  }
}
