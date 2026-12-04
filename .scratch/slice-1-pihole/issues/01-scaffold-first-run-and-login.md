# 01: Scaffold, first run and login

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the first thing that runs end to end. On first start, Kankyō writes a setup code to the container log. The first-run screen asks for that code, then for a username and password. After that, the owner logs in, lands on an empty Board page, and can log out.

This includes the bare monorepo (server, web, shared core) and a server factory that takes its dependencies (database path, keys path, clock, logger) so tests can build it in-process. Migrations run at boot, the master key is generated in `/keys` with `0600` on first start, and the server serves the built web app. The logger masks passwords from day one (ADR-0003). The setup code is the one deliberate exception, allowed by ADR-0005.

> **Localhost only.** Login has no rate limiting until ticket 02 is done. Until then, Kankyō must not be reachable through Caddy or from any device other than `localhost`. The Caddy site block stays disabled until ticket 02 is complete (`docs/deployment.md`).

**Blocked by:** 00

**Status:** ready-for-agent

- [ ] A fresh start writes a setup code to the log and generates the master key; restarting before setup is done generates a new code
- [ ] Setup fails without the logged code, succeeds with it, and the code works only once
- [ ] The setup endpoint refuses every request once a user exists
- [ ] Once a user exists, restarting the server neither generates nor prints a setup code (tested against the captured log)
- [ ] Login with username and password sets an `HttpOnly`, `Secure`, `SameSite=Strict` session cookie; only the token's hash is stored
- [ ] Logging out deletes the session on the server
- [ ] Every page except first run and login requires a session
- [ ] The password never appears in captured logs
- [ ] All of the above covered by Seam 1 tests (in-process server through the typed client)
- [ ] Works on `http://localhost` in development
- [ ] DESIGN.md exists and records density and the look of both themes; both themes meet WCAG 2.2 AA contrast.
