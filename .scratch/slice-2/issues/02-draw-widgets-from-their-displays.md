# 02: Draw Widgets from their Displays

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** one Widget component that draws any Widget from its Data points' Displays (`number`, `status_badge`, `list`), with Pi-hole's Actions row as the only per-App part, replacing the hand-built Pi-hole Widget. This realigns the code with ADR-0011. The one visible change is the unit spacing: a non-breaking space before every unit, `%` included. See the spec, "Ticket 02".

**Blocked by:** 01

**Status:** done

- [x] The Board draws every Widget with the generic component; the accessible name stays "‹title›, ‹Instance name›"
- [x] The percent scale belongs to the `percent` kind: every percent reading carries it
- [x] Pi-hole's Actions row keeps every behaviour (focus, busy, failure, checking… after a failed Action, the Actions-off hint)
- [x] No visible change in any Pi-hole state other than the unit spacing: ok, paused with the live countdown, disabled, unknown, down with stale data, checking…, invalid password, certificate changed, placeholders, the Actions-off hint (component and layout tests)
- [x] A non-breaking space before every unit, drawn and in the accessible text ("8,5 %"); the unit stays small and muted
- [x] `DESIGN.md` records the unit rule; the README screenshots (`docs/screenshots/`) are regenerated

**Notes from the implementation (2026-12-17):**
- `Widget` (`apps/web/src/features/board/widget.tsx`) draws any `BoardWidget` from its Displays (`displays.tsx`); `PiholeActions` (`pihole-actions.tsx`) is Pi-hole's part, chosen per App in `live-board.tsx`. The age line and the Status mark moved to their own files unchanged. `pihole-widget.tsx` is gone.
- A status word's glyph and tone come from one table in `displays.tsx` (enabled, disabled, paused, unknown); a word not in it is drawn plainly. A status with time left says it, counting down.
- No visible change other than the units, checked by pixel diff: every Pi-hole state on the layout page (ok, down, invalid password, checking…, certificate changed, longest ages, placeholders, Actions on, paused, disabled) at 1440 px light and dark and 360 px light was identical between the old Widget and the generic one (39 screenshots, 0 changed pixels). After the unit change, each state's only change sits in a 19×13 px box where the unit is.
- The space is U+202F, the narrow non-breaking space (the owner's choice on 2026-12-17, after seeing U+00A0 at 11px). It is drawn at reading size in the sans face, before the unit's 0.6em muted span: Martian Mono draws U+202F a full character wide (no narrower than U+00A0), and at the unit's size it measured 3px, barely more than the old 2px hairline. As drawn it is 4px. The preview's "3/3" is a denominator, so it takes no space.
- `apps/web/scripts/take-screenshots.ts` takes the README screenshots (`readme`) and the per-state screenshots (`states`); run it with an English locale for the README.
