import type { InstanceView } from "@kankyo/core";
import type { ActionOutcome } from "../integrations/index.js";
import type { InstancesContext } from "../instances/index.js";

/** InstancesContext plus a way to run an Action through the Instance's session and re-poll it. */
export interface ActionsContext extends InstancesContext {
  runAction: (instance: InstanceView, action: string, params: Record<string, unknown>) => Promise<ActionOutcome>;
}
