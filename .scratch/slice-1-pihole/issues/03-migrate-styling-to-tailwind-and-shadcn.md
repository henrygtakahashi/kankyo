# 03: Migrate styling to Tailwind v4 and shadcn/ui

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** move the web app's styling from the single plain `styles.css` to Tailwind CSS v4, with shadcn/ui for components, before ticket 04. Nothing changes visually.

- **Every existing screen is migrated:** first run (setup code and owner steps), login, the empty Board, the Board Widgets, the page foot and the theme control.
- **No visual change:** both themes look the same as before at 1440px and 360px.
- **The design preview keeps working** (`apps/web/preview/board.html`, every state).
- **The ticket 01 Widget test** is rewritten to query by role and accessible name instead of CSS classes and `styles.css`.

**Position:** done after ticket 02 and before ticket 04 (`ORDER.md`).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] First run, login, the empty Board, the Board Widgets, the page foot and the theme control are styled with Tailwind v4 and shadcn/ui
- [ ] No visual change: checked in both themes at 1440px and 360px
- [ ] The design preview keeps working in every state
- [ ] The ticket 01 Widget test queries by role and accessible name, not by CSS classes or `styles.css`
- [ ] No leftover `styles.css` rules
- [ ] All tests pass; lint and typecheck are clean
