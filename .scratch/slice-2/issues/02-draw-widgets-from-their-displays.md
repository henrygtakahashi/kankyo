# 02: Draw Widgets from their Displays

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** one Widget component that draws any Widget from its Data points' Displays (`number`, `status_badge`, `list`), with Pi-hole's Actions row as the only per-App part, replacing the hand-built Pi-hole Widget. This realigns the code with ADR-0011. The one visible change is the unit spacing: a non-breaking space before every unit, `%` included. See the spec, "Ticket 02".

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The Board draws every Widget with the generic component; the accessible name stays "‹title›, ‹Instance name›"
- [ ] The percent scale belongs to the `percent` kind: every percent reading carries it
- [ ] Pi-hole's Actions row keeps every behaviour (focus, busy, failure, checking… after a failed Action, the Actions-off hint)
- [ ] No visible change in any Pi-hole state other than the unit spacing: ok, paused with the live countdown, disabled, unknown, down with stale data, checking…, invalid password, certificate changed, placeholders, the Actions-off hint (component and layout tests)
- [ ] A non-breaking space before every unit, drawn and in the accessible text ("8,5 %"); the unit stays small and muted
- [ ] `DESIGN.md` records the unit rule; the README screenshots (`docs/screenshots/`) are regenerated
