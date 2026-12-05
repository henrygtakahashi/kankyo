# 08: Default Widget with live Data points

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** saving an Instance creates its Default Widget on the Board, and the Widget shows total queries, percent blocked and blocking status (enabled, disabled, or paused with time remaining), refreshed every 15 seconds.

This introduces the Capability declaration in the shared core (ADR-0011): Data points with value kinds, Actions with Risk level and parameter schema, Displays, and the Default Widget selection. It also adds the Pi-hole Integration's three Data points, one SID per Instance (reused, renewed on expiry, logged out on shutdown), the poller, and the Snapshot saved in SQLite on every successful poll. The Board renders on a 12-column grid and stacks into a single column on narrow screens (ADR-0012).

**Blocked by:** 00, 07

**Status:** done

- 2026-12-05: Done, in small commits on `slice-1/08-default-widget`, each passing the full tests, lint, typecheck and build; 142 tests, plus the contract test, skipped by default. Decisions and differences worth knowing:
  - **No Action buttons yet (the owner's decision):** the Default Widget stores both Actions in its selection and the Board response lists them, but the Widget shows no Action row. Ticket 10 turns them on with their audit trail.
  - **Layout:** the code follows ADR-0015's feature layout. Polling (the poller, Status and Snapshots) is its own feature, `features/polling`. The Board is `features/board`, holding the Widgets store and `GET /api/board`. The Instance routes announce saves, changes and deletes through `instanceEvents`, which the server factory wires to the Default Widget and the poller, so Instances import neither.
  - **The clock** gains `after(ms, run)`, so polls run on the injected clock; the test harness's `tick` moves it and waits for the polls that fell due. The server's `close()` is now async (it logs out of every Instance first) and safe to call twice.
  - **Status:** held in memory, unknown at boot. ok, down and auth_error are set by the poller, but their tests and their look on the Board belong to ticket 09. A Data point key the declaration no longer has is left out of the Board for now; ticket 09 turns it into a placeholder.
  - **Fixtures:** the owner recorded `dns-blocking`, `stats-summary` and `expired-sid` with the extended recorder (read calls only). The hygiene check now lets a key of words joined by underscores through, in either case, for Pi-hole's summary (`domains_being_blocked`, `EXTERNAL_BLOCKED_NULL`); a long key without underscores is still caught.
  - **The contract test** passed against the owner's Pi-hole on 2026-12-05 (`KANKYO_PIHOLE_URL` and `KANKYO_PIHOLE_PASSWORD` in the environment).
  - **The web Board** loads before the first paint, asks again every 5 s, and redraws every second on the server's clock. Fixed in passing: a Widget with no data showed "—%"; the unit now appears only beside a number.
  - **Seen in the real app** against the fake Pi-hole, both themes, 1440 and 360px: the Widget appears after saving and changes to "paused · 5:00 left" on the next poll, with no reload. The 60 existing screenshots stay identical apart from the empty Board's "as of" time, which now comes from the server's clock.

- [x] Saving an Instance creates its Default Widget; deleting the Instance removes it and its Snapshot
- [x] The Widget shows the three Data points from the fake Pi-hole and updates on the next poll
- [x] Several polls use one login (tested)
- [x] **Expired SID:** the fake answers `401`, the server logs in again exactly once, and the next read succeeds with the new SID (tested)
- [x] Shutdown calls `DELETE /api/auth` (tested)
- [x] The Board response is added to the secrets check
- [x] The Pi-hole SID never appears in captured logs, error messages or any response (tested)
- [x] An opt-in contract test runs the read-only calls (auth, blocking, summary, logout) against the real Pi-hole when its URL and password are given in environment variables, and is skipped otherwise. It never pauses blocking
