/** Integrations: Kankyō's built-in support for each App. Its public entry point. */
import type { AppKey, ConnectionOutcome } from "@kankyo/core";
import { testPiholeConnection, type ConnectionTarget } from "./pihole/connection-test.js";

export type { ConnectionTarget } from "./pihole/connection-test.js";

const connectionTests: Record<AppKey, (target: ConnectionTarget) => Promise<ConnectionOutcome>> = {
  pihole: testPiholeConnection,
};

/** Tests the connection to an Instance of the given App with the given Credential. */
export function testConnection(app: AppKey, target: ConnectionTarget): Promise<ConnectionOutcome> {
  return connectionTests[app](target);
}
