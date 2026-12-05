# Spec: Slice 1, Pi-hole end to end

Status: ready-for-agent

## Problem Statement

I run a homelab with a Pi-hole, and to check it or pause blocking I have to open its own admin UI, log in and dig through it. I want Kankyō, my own dashboard running inside the homelab, to show me at a glance whether my Pi-hole is working and what it is doing, and to let me pause or resume blocking with one click. My Pi-hole's credential and its data (which amounts to my household's browsing history) must never leave the homelab, appear in a log, or reach the browser.

Nothing exists yet. This slice is the first end-to-end proof of Kankyō's architecture: first run, login, one Instance, polling, a Snapshot, a Widget on the Board, and one audited Action.

## Solution

On first start Kankyō writes a setup code to the container log. I enter it on the first-run screen and create my username and password, then log in with a session cookie. From the UI I add a Pi-hole Instance (URL and app password), test the connection, and save it. The Credential is encrypted with a master key kept in `/keys` and is never shown again.

Saving the Instance places a Default Widget on the Board. It shows total queries, percent blocked and blocking status, refreshed every 15 seconds. If the Pi-hole goes down, the Widget says "down · last data X min ago" and keeps showing the last Snapshot, even across a Kankyō restart. If the Credential is rejected, it says "invalid password". When I switch Actions on for the Instance, the Widget offers Pause (5, 15 or 30 minutes) and Resume. Every attempt is recorded as an Audit entry, which I can see on an activity page.

## User Stories

### First run and access

1. As the homelab owner, I want Kankyō to write a single-use setup code to the container log on first start, so that only someone with access to the host can claim the installation.
2. As the homelab owner, I want the first-run screen to ask for that setup code before anything else, so that another device on my network can't claim Kankyō before I do.
3. As the homelab owner, I want to choose a username and a password on the first-run screen, so that the login form doesn't change when more users arrive and my password manager can save the login.
4. As the homelab owner, I want the setup code to stop working once my user is created, so that nobody can run setup a second time.
5. As the homelab owner, I want the setup endpoint to refuse all requests once a user exists, so that a replayed or guessed code can't create a second account.
6. As the homelab owner, I want to log in with my username and password and stay logged in through a session cookie, so that I don't type my password on every visit.
7. As the homelab owner, I want my session to last 30 days from my last use, so that a device I use regularly stays logged in.
8. As the homelab owner, I want every session to end 90 days after login no matter how active it is, so that a stolen cookie can't live forever.
9. As the homelab owner, I want to log out and have the session deleted on the server, so that the cookie is useless afterwards.
10. As the homelab owner, I want a "log out everywhere" action that ends every session except the one I'm using, so that I can cut off a lost or untrusted device.
11. As the homelab owner, I want repeated failed logins to be rate-limited, so that another device on the LAN can't guess my password quickly.
12. As the homelab owner, I want every page except first-run and login to require a valid session, so that nothing is visible without logging in.

### Adding a Pi-hole Instance

13. As the homelab owner, I want to pick Pi-hole from a list of Apps, so that adding an Instance starts from what Kankyō supports.
14. As the homelab owner, I want to enter the Pi-hole's URL and app password and test the connection before saving, so that I know the setup works.
15. As the homelab owner, I want saving to be blocked when the test says the Credential was rejected, so that I don't save a password that can't work.
16. As the homelab owner, I want a "Save anyway" option when the Pi-hole is unreachable, so that I can set it up while it's rebooting. It then starts as down.
17. As the homelab owner, I want to see a self-signed certificate's SHA-256 fingerprint and choose whether to trust it during setup, so that Kankyō pins exactly that certificate and never turns off verification.
18. As the homelab owner, I want plain `http://` URLs to be accepted without a warning, so that my LAN-only Pi-hole works as it is.
19. As the homelab owner, I want to give the Instance a name, defaulting to "Pi-hole", so that I can tell Instances apart later.
20. As the homelab owner, I want the UI to show only that a password was saved and when, never the password itself, so that the secret can't leak through the browser.
21. As the homelab owner, I want to re-test the connection of a saved Instance, so that I can check it after changing something on the Pi-hole.
22. As the homelab owner, I want to replace the Instance's Credential, so that I can recover after changing the Pi-hole app password.
23. As the homelab owner, I want to trust a new certificate when the Pi-hole's certificate changes, so that the Instance stops being down for "certificate changed".
24. As the homelab owner, I want to delete an Instance and have its Credential, Snapshot and Widgets removed with it, while its Audit entries stay readable, so that cleanup is complete and history isn't rewritten.
25. As the homelab owner, I want each new Instance to start with Actions switched off, so that Kankyō is read-only until I decide otherwise.
26. As the homelab owner, I want to switch Actions on or off for an Instance, so that I control which Instances Kankyō may change.

### The Board and the Default Widget

27. As the homelab owner, I want saving an Instance to create its Default Widget on the Board, so that I see data without building anything.
28. As the homelab owner, I want the Pi-hole Default Widget to show total queries over Pi-hole's own 24-hour window, so that I see how busy DNS is.
29. As the homelab owner, I want it to show percent blocked over the same window, so that I see how much is filtered.
30. As the homelab owner, I want it to show blocking status as a badge (enabled, disabled, or paused with time remaining), so that I can tell at a glance whether I'm protected.
31. As the homelab owner, I want the data to refresh about every 15 seconds without reloading the page, so that the Widget is current.
32. As the homelab owner, I want a down Instance to show "down · last data X min ago" along with its last Snapshot, so that I keep the last known values and know how old they are.
33. As the homelab owner, I want a rejected Credential to show "invalid password" on the Widget, so that I know to fix the Credential rather than the network.
34. As the homelab owner, I want the last Snapshot to survive a Kankyō restart with its real age, so that a restart doesn't make me think there's no data.
35. As the homelab owner, I want a "checking…" marker after a restart until the first poll finishes, so that I don't mistake old data for live data.
36. As the homelab owner, I want the Board to keep loading when a Widget refers to a Data point or Action that Kankyō no longer declares, so that one stale key after an update never breaks my Board.
37. As the homelab owner, I want such a stale entry to appear as a "no longer available" placeholder I can remove, so that Kankyō never deletes my choices without asking.
38. As the homelab owner, I want a stale Action placeholder to be impossible to click, so that I can never trigger something that no longer exists.
39. As the homelab owner, I want the Board to stack Widgets in a single column on a narrow screen, so that it works on my phone browser.
40. As the homelab owner, I want to move through the Board and its Actions with the keyboard, so that I don't need a mouse.

### Pause and Resume

41. As the homelab owner, I want to pause blocking for 5, 15 or 30 minutes from the Widget, so that I can let a blocked site through briefly.
42. As the homelab owner, I want Pause and Resume to run without a confirmation dialog, since they're safe and reversible, so that they take one click.
43. As the homelab owner, I want pausing while already paused to replace the timer, so that the latest choice wins.
44. As the homelab owner, I want to resume blocking early, so that I don't have to wait for the timer.
45. As the homelab owner, I want the Widget to update right after an Action, so that I see the new status without waiting for the next poll.
46. As the homelab owner, I want Action buttons disabled with a short reason while the Instance is down, its Credential is rejected, or its Status is still unknown, so that I don't trigger something that can't work.
47. As the homelab owner, I want Action buttons hidden when Actions are switched off for the Instance, so that a read-only Instance looks read-only.
48. As the homelab owner, I want the server to refuse an Action when Actions are switched off and record the refusal as a `denied` Audit entry, even if a stale tab sends it, so that the read-only rule can't be bypassed from the browser.
49. As the homelab owner, I want every Action attempt recorded with when, which device, which App and Instance name, the parameters and the result (ok, error or denied), so that I can review what Kankyō did.
50. As the homelab owner, I want an Audit entry to keep the Instance name and App as they were at that moment, so that renaming or deleting the Instance never changes history.
51. As the homelab owner, I want to see recent Audit entries on a simple activity page, so that I can check what happened.
52. As the homelab owner, I want Audit entries kept for 90 days and then deleted by a daily cleanup, so that history is bounded.
53. As the homelab owner, I want an Audit entry to be impossible to change, or to delete before 90 days, so that the record can be trusted.

### Privacy and secrets

54. As the homelab owner, I want no API response ever to contain the Credential (including the add-Instance response, error responses and the Board), so that the secret never reaches the browser.
55. As the homelab owner, I want the Pi-hole password and SID never to appear in logs, Audit entries or error messages, so that a log or backup leak doesn't expose them.
56. As the homelab owner, I want no domain names in Kankyō's logs, Snapshots or error messages, so that my browsing history stays inside the Pi-hole.
57. As the homelab owner, I want Kankyō to make no request to anything outside my homelab, so that the zero-third-parties principle holds.

### Pi-hole session handling

58. As the homelab owner, I want Kankyō to reuse one Pi-hole SID per Instance across polls, so that it doesn't use up Pi-hole's limited sessions.
59. As the homelab owner, I want Kankyō to log in again only when the SID has expired, so that an expired session recovers without errors.
60. As the homelab owner, I want Kankyō to log out of every Pi-hole on shutdown, so that it doesn't leave sessions behind.

## Implementation Decisions

Vocabulary follows `GLOSSARY.md`; the decisions in `docs/adr/` 0001–0015 apply throughout. Deployment prerequisites are in `docs/deployment.md`.

### Modules

- **Core (shared package).** zod schemas and types shared by the server and web:
  - **Integration declaration:** App key, display name, polling interval, Data points, Actions, and the Default Widget selection with its default size.
  - **Data point declaration:** key, label, value kind (`count`, `percent`, `duration`, `status` with the values the Integration declares, `list`), optional unit.
  - **Action declaration:** key, label, Risk level, and a parameter schema.
  - **Display** (`number`, `status_badge`, `list`), and which Displays each value kind allows.
  - **Board response** and **Audit entry** shapes.
- **Pi-hole Integration (server).** Deep module: its interface is the declaration plus "read Data points" and "run Action". Internally it owns the Pi-hole v6 HTTP calls, the SID lifecycle and the mapping into Data points.
  - **Data points:** `queries_total` (count) and `percent_blocked` (percent) from `GET /api/stats/summary`; `blocking_status` (status: enabled / disabled / paused with remaining seconds) from `GET /api/dns/blocking`. Any blocking value Pi-hole reports outside those maps to a neutral "unknown" badge value.
  - **Actions:** `pause_blocking` (safe, parameter `duration_minutes` ∈ {5, 15, 30}) and `resume_blocking` (safe, no parameter).
  - **Minutes to seconds:** the conversion happens **only** in the Pause Action's definition, which sends `{"blocking": false, "timer": minutes × 60}`. Nothing else in the codebase knows Pi-hole's unit.
  - **SID handling:** one SID per Instance, held in memory, reused by every read and Action. When Pi-hole returns `401` on a call made with a SID, the module logs in again once and retries once. A second `401` makes the Status `auth_error`. On shutdown it calls `DELETE /api/auth` for each Instance.
- **Instances (server).** Create, re-test, replace the Credential, trust a certificate, rename, switch Actions on or off, delete.
  - **Connection test outcomes:** `ok`, `credential_rejected` (blocks saving), `unreachable` (allows "Save anyway"), or `untrusted_certificate` (returns the SHA-256 fingerprint so the user can choose to trust it).
  - **Credentials:** encrypted with AES-256-GCM using the master key from `/keys` before storage. There is no read path that returns plaintext to an HTTP handler.
- **Poller (server).** One loop per Instance at its Integration's interval (15 s for Pi-hole), driven by the injectable clock.
  - **Status:** success → `ok`, and the Snapshot is overwritten in SQLite; unreachable, timeout or pinned-certificate mismatch → `down`; Credential rejected after re-auth → `auth_error`. Status is held in memory and starts unknown at boot.
  - **After an Action:** the poller re-polls that Instance immediately.
- **Board (server + web).** The server builds the Board response: Widgets with placement, the Instance's Status (or unknown) and Snapshot age, and items resolved against the current declaration. Unknown Data point or Action keys become placeholder items. The web app renders it on a 12-column grid, stacked in a single column on narrow screens in reading order of (y, x).
  - **Action buttons:** disabled with a reason when Status isn't `ok`, hidden when Actions are switched off.
  - **Placeholders:** removable; an Action placeholder renders as inert, non-interactive content.
  - **Removing a placeholder:** deletes that one Widget entry.
- **Actions and audit (server).** An Action request names the Instance, the Action key and its parameters, which are validated against the Action's declared schema.
  - **Actions switched off:** the request is refused and audited as `denied`.
  - **Otherwise:** the Action runs. The result is audited as `ok` or `error`, with a scrubbed error message.
  - **What an Audit entry stores:** plain-text copies of username, device (`web` in this slice), App and Instance name, plus the Action key, parameters and result.
  - **Activity page:** lists recent Audit entries, read-only.
  - **Daily cleanup job:** deletes entries older than 90 days.
- **Access (server + web).** First run, login, sessions, "log out everywhere", rate limiting, CSRF, security headers.
  - **Setup code:** generated in memory when no user exists, written to the container log, regenerated on each start until claimed, and invalid once the user exists. This is the one deliberate exception to ADR-0003, and ADR-0005 allows it.
  - **Session tokens:** random, and only their hash is stored. Each request pushes expiry to now + 30 days, capped at created + 90 days.
  - **Login rate limiting:** in memory, per client address. Behind Caddy, the client address comes from Caddy's forwarded headers, trusted only from the proxy (ADR-0013).
  - **CSRF:** same-origin check on every state-changing route against the configured origin (`https://<private name>` in deployment, `http://localhost` in development). CORS is closed.
  - **Security headers:** a strict CSP with no third-party sources.
- **Bootstrap (server).**
  - **Master key:** generated in `/keys` with `0600` permissions on first start.
  - **Migrations:** run at boot.
  - **Server factory:** takes its dependencies (database path, keys path, clock, logger) so tests can build it in-process.
  - **Web app:** the server serves the built web app.
  - **Behind Caddy:** the container publishes no port and joins the external `proxy` network. Caddy terminates TLS with its internal CA (ADR-0013). Kankyō itself listens on plain HTTP inside that network only.
- **Logging (server).** One logger used everywhere, which masks passwords, SIDs, session and device tokens and any Credential value before writing.

### Schema

The schema follows `docs/references/kankyo-schema.sql` as updated on 2026-12-04, written as versioned migrations: `users`, `sessions` (with the 90-day absolute check), `instances`, `credentials`, `snapshots`, `widgets` (with placement), `widget_data_points`, `widget_actions`, `audit_log` (no foreign keys; an update trigger and a retention-only delete trigger), and `settings`. `devices` and `links` may be created now but are unused in this slice.

### API contracts

- **One typed contract:** the web client is typed from the server routes through Hono RPC, using the core schemas.
- **Never returned:**
  - any field that carries the Credential, in any shape
  - error bodies with secrets, SIDs or domain names in them
- **Instances:** every Instance response includes the date the Credential was saved and the last test result, never the Credential itself.

## Testing Decisions

### What makes a good test

- Tests check behavior through public seams: HTTP requests in, HTTP responses out, plus what the fake Pi-hole received. They don't check internal function calls, private module layout or table contents, except for the one database-level retention test below.
- A test reads as a scenario from the user stories.

### Seam 1: the server HTTP API in-process, against a fake Pi-hole (the main seam)

- **Setup:**
  - **Server:** built by the server factory with a temp SQLite file, a temp `/keys` folder, a controllable clock and a capturing logger.
  - **Requests:** sent with real cookies and CSRF headers through the typed client.
  - **Fake Pi-hole:** a real localhost HTTP server. It replays responses recorded from the real Pi-hole, stored in the repository after being checked for domains and secrets. It records every request it receives, and can be scripted to:
    - expire the SID
    - reject the password
    - time out
    - serve a self-signed certificate, or change it
- **Tests required:**
  - **First run:**
    - setup fails without the code from the captured log and works with it
    - the code works once
    - the setup endpoint is refused once a user exists
  - **Sessions:**
    - login and logout
    - sliding 30-day expiry and absolute 90-day expiry (by advancing the clock)
    - "log out everywhere" ends other sessions and keeps the current one
    - rate limiting by client address. When a request comes from the trusted proxy, the address is taken from the forwarded header. When it comes from any other source, the forwarded header is ignored, so spoofing it doesn't escape the limit.
    - CSRF refusal on cross-origin requests
  - **Adding an Instance:**
    - each connection-test outcome: rejected blocks saving, unreachable allows "Save anyway", untrusted certificate returns a fingerprint and trusting it pins it
    - a later certificate change makes the Instance `down`
  - **Polling and Status:**
    - a Snapshot is written on success
    - Status becomes `down` and then `auth_error` in the matching failure cases
    - the Board shows the Snapshot's age while `down`
    - restart: a second server on the same database shows the saved Snapshot with Status unknown until the first poll
  - **SID lifecycle:**
    - several polls use one login
    - **the expired-SID path:** the fake answers `401` to the SID, the server logs in again exactly once, and the next read succeeds with the new SID
    - shutdown calls `DELETE /api/auth`
  - **Pause and Resume:**
    - **Pause 5, 15 and 30 minutes send `timer` 300, 900 and 1800**, as seen by the fake Pi-hole
    - Resume sends blocking enabled
    - re-pause replaces the timer
    - each attempt produces an Audit entry with the right copies and result
    - with Actions switched off, the request is refused and audited as `denied`
  - **Audit copies:** renaming and then deleting the Instance leaves past Audit entries unchanged.
  - **Stale Capability key (ADR-0011):** a Board whose Widget refers to an unknown Data point and an unknown Action loads, and returns both as placeholder items next to the valid ones. Removing a placeholder works.
  - **Secrets:** across all the scenarios above, a check asserts that:
    - no response body or header contains the Credential: the add-Instance response, re-test, every error response, the Board, and the activity page
    - the password and SID never appear in the captured logs, in Audit entries or in error messages

### Seam 2: Board component test (web)

- **Setup:** renders the Board from Board-response fixtures.
- **Tests required:**
  - an Action placeholder can't be clicked or focused as a button
  - Action buttons are disabled with a reason when Status is `down`, `auth_error` or unknown
  - Action buttons are hidden when Actions are switched off
  - a Data point placeholder shows "no longer available" with a remove control

### Database-level test: audit retention

- **Why it's a separate seam:** the retention rule lives in a SQLite trigger that uses SQLite's own clock, which the server's fake clock can't reach.
- **Test:** against a migrated database, a fresh Audit entry can't be deleted, and an entry dated more than 90 days ago is deleted by the cleanup job.

### Pi-hole contract test (opt-in, against the real Pi-hole)

- **What it does:** runs the Pi-hole Integration against a real Pi-hole using only read calls: auth, `GET /api/dns/blocking`, `GET /api/stats/summary`, then logout. It **never** pauses or changes anything.
- **When it runs:** it's skipped unless environment variables provide the URL and password.
- **Purpose:** to detect drift between the recorded fake responses and the real Pi-hole. The response shapes it asserts are the same ones the fake replays.

### Manual acceptance check (slice 1 done criterion)

Against the real Pi-hole at `http://192.168.1.2:8081`:
1. Switch Actions on for the Instance.
2. Pause blocking for 5 minutes from the Widget.
3. Confirm that Pi-hole's own UI shows blocking disabled with about 5 minutes remaining.
4. Resume from the Widget.

### Prior art

None. This is a greenfield repository, and these tests become the prior art for later slices. Seam 1 and the fake-server pattern are reused by every later Integration.

## Out of Scope

- **User-built Widgets:** the Widget editor, and dragging or placing Widgets on the grid. The Default Widget is the only one.
- **More than one Instance in the UI:** the model already supports it.
- **Health indicator:** the "is everything OK?" view, deferred to slice 2.
- **Other Pi-hole data:** top domains, top clients, any query log.
- **Sparklines:** and any stored history of Data point values.
- **Timeline, command palette, notifications, Android app:** including device tokens. `devices` is unused.
- **Other session controls:** the active-sessions screen and changing the password.
- **Links:** Dockge and Cockpit.
- **Configurable settings:** polling interval, audit retention.
- **Proxy setup:** configuring Caddy (including its `remote_ip` allowlist), DNS, WireGuard or device CA trust. These live outside the repository (`docs/deployment.md`).
- **More users:** sign-up, invitations or any second-user flow. There is exactly one user (ADR-0004).
- **Confirm and dangerous Actions:** the confirmation dialog and typed-confirmation flows. No slice 1 Action uses them.
- **Browser end-to-end tests:** no Playwright suite.

## Further Notes

- **Ticket order:** vertical slices, each ending in something visible in the browser. The outline below is the original plan; the ticket files, their numbers and their binding order are in `ticket-order.md`:
  1. **First-run setup and login:** setup code, user creation, login, logout, "log out everywhere", sessions, security headers, login rate limiting with forwarded headers trusted only from the proxy (and its test). Includes bootstrap: migrations, master key, the server serving the web app.
  2. **Add a Pi-hole Instance with the connection test:** Instance screens, every test outcome, encrypted Credential, certificate trust, re-test, replace, delete, the Actions switch.
  3. **Default Widget with live Data points:** poller, SID lifecycle, Snapshot, Status, the Board with grid and stacking, stale-key placeholders, the contract test.
  4. **Pause/Resume with Audit entries:** both Actions, the seconds conversion, the audit trail and activity page, retention cleanup, the manual acceptance check.
  5. **Container image and deployment:** the Dockerfile and compose file for the single hardened container behind Caddy, and the checks through Caddy left from session hardening.
  6. **UI critique and polish:** using Impeccable with Playwright MCP. This ticket records the manual UI checks: keyboard navigation, single-column stacking on narrow screens, and every status badge state. These are manual checks, not automated tests.
- **HTTPS:** Kankyō is served by Caddy with `tls internal` under a private name such as `kankyo.home.arpa` (ADR-0013). Login is done when it works both on `http://localhost` in development (ticket 01) and through Caddy at the private name from another device (ticket 04, session hardening; checked in ticket 11, container image and deployment). The outside prerequisites (the Pi-hole DNS record, the Caddy site block, installing the root CA on each device) are listed in `docs/deployment.md`. They're set up by hand, not by this repository.
- **Fixture hygiene:** recorded Pi-hole responses must be checked for domains, client names and SIDs before they're committed (ADR-0002, ADR-0003).
- **No third parties in development either:** no hosted CI. `EXPO_NO_TELEMETRY` doesn't apply yet, since there's no mobile app in this slice.
