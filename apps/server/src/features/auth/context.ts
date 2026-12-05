import type { AppContext } from "../../shared/context.js";
import type { LoginLimiter } from "./rate-limit.js";

/** AppContext plus the state only auth uses. The server factory builds one object with both. */
export interface AuthContext extends AppContext {
  /** The first-run setup code, held in memory only; null once used or when a user exists. */
  setup: { code: string | null };
  loginLimiter: LoginLimiter;
}
