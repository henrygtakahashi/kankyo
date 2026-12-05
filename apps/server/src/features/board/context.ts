import type { Status } from "@kankyo/core";
import type { InstancesContext } from "../instances/index.js";

/** InstancesContext plus the poller's view of each Instance, which the Board shows. */
export interface BoardContext extends InstancesContext {
  statusOf: (instanceId: string) => Status;
}
