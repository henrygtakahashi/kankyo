# 07: Default Widget with live Data points

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** saving an Instance creates its Default Widget on the Board, and the Widget shows total queries, percent blocked and blocking status (enabled, disabled, or paused with time remaining), refreshed every 15 seconds.

This introduces the Capability declaration in the shared core (ADR-0011): Data points with value kinds, Actions with Risk level and parameter schema, Displays, and the Default Widget selection. It also adds the Pi-hole Integration's three Data points, one SID per Instance (reused, renewed on expiry, logged out on shutdown), the poller, and the Snapshot saved in SQLite on every successful poll. The Board renders on a 12-column grid and stacks into a single column on narrow screens (ADR-0012).

**Blocked by:** 00, 06

**Status:** ready-for-agent

- [ ] Saving an Instance creates its Default Widget; deleting the Instance removes it and its Snapshot
- [ ] The Widget shows the three Data points from the fake Pi-hole and updates on the next poll
- [ ] Several polls use one login (tested)
- [ ] **Expired SID:** the fake answers `401`, the server logs in again exactly once, and the next read succeeds with the new SID (tested)
- [ ] Shutdown calls `DELETE /api/auth` (tested)
- [ ] The Board response is added to the secrets check
- [ ] The Pi-hole SID never appears in captured logs, error messages or any response (tested)
- [ ] An opt-in contract test runs the read-only calls (auth, blocking, summary, logout) against the real Pi-hole when its URL and password are given in environment variables, and is skipped otherwise. It never pauses blocking
