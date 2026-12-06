# 12: UI critique and polish

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** a critique and polish pass over every slice 1 screen (first run, login, Board, Instance setup and settings, activity page), using Impeccable with Playwright MCP, against the design context from ticket 00. The checks below are manual and recorded here; they aren't automated tests.

**Blocked by:** 00, 04, 11

**Status:** ready-for-agent

- [ ] Impeccable critique run on each screen and its material fixes applied
- [ ] Manual check: keyboard navigation through the Board and its Actions, and through every form
- [ ] Manual check: the Board stacks into a single column on narrow screens, in reading order
- [ ] Manual check: every status badge state (enabled, disabled, paused with time remaining, unknown) and every Widget state (ok, down, invalid password, checking…, placeholders)
- [ ] Manual check (from ticket 02): with the Playwright MCP, load the setup, login and Board pages in a real browser with the device set to dark and then light, and confirm there is no flash of the wrong theme on a hard reload, for each of System, Light and Dark
- [ ] Manual check (from ticket 02): with System chosen, switching the device between light and dark updates an open page without a reload
- [ ] Results of the manual checks recorded in this ticket

## Notes

- 2026-12-05, from the owner (adds no criterion and changes neither scope nor order): "The checking… state currently uses the same red hatched line and salmon text as down. Checking is a transient state, not a failure: give it a neutral, muted treatment (no red, no failure hatching) so that down and checking are distinguishable at a glance, with the text still carrying the meaning and AA contrast in both themes." Recorded as pending in DESIGN.md (Pending).
- 2026-12-06, the owner's decisions after the critique (`apps/web/.impeccable/critique/2026-12-06T06-13-57Z__src.md`):
  - **Scope added to this ticket, approved by the owner** "because they fix states that are misleading or hidden today". Each follows the usual rules: tests by role and accessible name, no control moves when state changes, never colour alone, AA contrast in both themes, fits at 360px.
    - **Live Status on the Instance pages:** the list and an Instance's page show the live Status mark with its age; the connection test is labelled as the last test, a secondary fact.
    - **Actions-off hint:** with Actions off, one muted line where the Action row would be, linking to the Instance page's switch.
    - **Checking after a failed Action:** when an Action fails as unreachable, the Widget shows checking… until the re-poll answers, not a green "ok" over the failure.
  - **Out of this ticket:** the health line and tab title. The Health indicator was decided for slice 2 (it needs at least two Instances); recorded in `.scratch/slice-2/notes.md`.
  - **checking… (the pending item):** a dashed muted line. "Same muted tone as the text, no red and no hatching, no animation on the dashes (the spinner in the badge is enough, and it stops under reduced motion). The line keeps the same height as in ok and down, so nothing moves when the state changes, and its contrast is at least 3:1 against the card in both themes."
  - **The age phrase on phones:** shorter below the narrow width ("invalid password · 4 min ago"), the same words on wide screens. "Screen readers still get the full phrase ("invalid password, last data 4 minutes ago") at every width, so only the visible text shortens. The switch is by available width, not device detection, and the line never wraps at 360px in any failure state (down, invalid password, certificate changed, checking…). Add a layout test at 360 for all of them."
  - **Ground:** keep `#F1EEE8`. The detector's `cream-palette` finding is reviewed and stays.

