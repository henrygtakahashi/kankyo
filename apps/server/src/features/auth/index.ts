/** Auth: first run, login, sessions, log out everywhere, login rate limiting. Its public entry point. */
export type { AuthContext } from "./context.js";
export { clientAddressResolver } from "./client-address.js";
export { LoginLimiter } from "./rate-limit.js";
export { hasUser, publicAuthRoutes, sessionRoutes } from "./routes.js";
export { currentSession, requireSession, type SessionEnv } from "./sessions.js";
export { generateSetupCode } from "./setup-code.js";
