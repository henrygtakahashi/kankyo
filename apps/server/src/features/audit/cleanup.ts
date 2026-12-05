import type { AppContext } from "../../shared/context.js";
import { cleanUpAudit } from "./store.js";

const DAY_MS = 86_400_000;

/** Runs the Audit cleanup at boot and then once a day on the server's clock. Returns a stop function. */
export function scheduleAuditCleanup(ctx: AppContext): () => void {
  let cancel = () => {};
  const run = () => {
    const deleted = cleanUpAudit(ctx.db);
    if (deleted > 0) ctx.logger.info("audit: old entries deleted", { deleted });
    cancel = ctx.clock.after(DAY_MS, run);
  };
  run();
  return () => cancel();
}
