# 12: UI critique and polish

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** a critique and polish pass over every slice 1 screen (first run, login, Board, Instance setup and settings, activity page), using Impeccable with Playwright MCP, against the design context from ticket 00. The checks below are manual and recorded here; they aren't automated tests.

**Blocked by:** 00, 04, 11

**Status:** done (2026-12-06)

- [x] Impeccable critique run on each screen and its material fixes applied
- [x] Manual check: keyboard navigation through the Board and its Actions, and through every form
- [x] Manual check: the Board stacks into a single column on narrow screens, in reading order
- [x] Manual check: every status badge state (enabled, disabled, paused with time remaining, unknown) and every Widget state (ok, down, invalid password, checking…, placeholders)
- [x] Manual check (from ticket 02): with the Playwright MCP, load the setup, login and Board pages in a real browser with the device set to dark and then light, and confirm there is no flash of the wrong theme on a hard reload, for each of System, Light and Dark
- [x] Manual check (from ticket 02): with System chosen, switching the device between light and dark updates an open page without a reload
- [x] Results of the manual checks recorded in this ticket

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

## Results (2026-12-06)

**Browser used for the checks.** The Playwright MCP isn't installed here, and adding it would bring in a third party. Every check ran instead in a real headless Firefox, driven over WebDriver BiDi by the repository's own helper (`apps/web/test/support/firefox.ts`), with Marionette to flip the device's colour scheme live. Screens were run against Kankyō's own server with the fake Pi-holes.

**Critique.** Impeccable critique of every slice 1 screen (first run, login, Board, Instance list, add and settings, Activity), two independent passes; score 28/40, saved in `apps/web/.impeccable/critique/2026-12-06T06-13-57Z__src.md`. Material fixes applied:
- P1, screens disagreeing about state: live Status with its age on the Instance list and page, the connection test labelled "Last test" (`GET /api/statuses`); checking… after an Action finds the Instance unreachable, until the re-poll answers.
- P2, checking… looking like down: dashed muted line, no red, no hatching, as tall as ok and down, 3:1 or more against the card in both themes (layout test).
- P2, the age phrase wrapping at 360: short phrase with the clock set aside, only where narrow and only in failure states; ok keeps the clock; full phrase for screen readers, the exact time as the title. Layout test: every failure state at 360 and the 4-column Widget at 1440 on one line, with the longest age.
- P2, keyboard and screen reader on the Widget: focus kept through Pause (busy button stays focusable, `aria-disabled`), through Resume going away (focus to "5 min") and through an Action that leaves the Instance checking…; reason ids from `useId`; each Widget named "<title>, <Instance name>".
- P2, Actions undiscoverable while off: "Actions are off. Allow Actions", linking to the Instance page's switch, which takes focus.
- Minor, applied: the age fill snaps back on a new Snapshot instead of sweeping backward (browser test); "as of" stays with its time on phones; the phone nav's focus ring clears its labels.
- Out of this ticket by the owner's decision: P1 health at a glance (health line, tab title), recorded for slice 2 in `.scratch/slice-2/notes.md`.
- Detector findings reviewed: `cream-palette` (the ground `#F1EEE8` stays, the owner's decision); the tiny-text finding is the deliberate 11px mono meta size; the stripes finding is a false positive (the hatching is a data state, not decoration).
- Minor, not applied (copy or design choices for the owner): the login lede after an error; Activity times without seconds, "owner · web" repeated, the lede promising sign-ins; the Add Instance URL placeholder and the "Save anyway" emphasis; brass for disabled blocking; disabled quiet buttons staying solid; the pinned fingerprint shown twice while comparing certificates.

**Keyboard.** Every form and the Board's Actions done by keyboard alone at 1440 light and 360 dark: first run, login, Pause/Resume, add Instance, the forms on an Instance's page and the delete dialog. The walk ran before the Actions-off link and the live Status were added; their focus behaviour is covered by component tests (the switch takes focus at `#actions`). The focus ring shows at every stop and every target is at least 24px. Login after first run focuses the password; a wrong password is selected for retyping; the dialog traps focus and Escape returns it to its trigger. Found and fixed: focus dropped after Pause and after Resume (now kept, with tests).

**Stacking.** One column at 360, two at 800, the three wide positions at 1440; the same reading order everywhere (DNS → Sync → Host → Containers → Music); no sideways overflow.

**Badge and Widget states.** Blocking enabled, disabled, paused with time left and unknown, and the Widget in ok, down, invalid password, checking…, certificate changed and with placeholders: each carries a glyph and a word, never colour alone, in both themes. The age phrase wrapping at 360 was found here and fixed (above).

**No theme flash.** No flash in any of 24 hard reloads: setup, login and Board × device dark and light × System, Light and Dark. A negative control (the theme script delayed by 300 ms) did flash and was caught, so the check can see one.

**System follows the device.** With System chosen, switching the device between light and dark updates an open page without a reload; Light and Dark stay as chosen.

**Contrast.** New text uses existing tokens, all AA: muted on the ground and the card 5.85 and 6.39 (light), 7.52 and 7.04 (dark); the ink link 14 or more. The checking… line is 3:1 or more against the card in both themes (layout test).

**Not done here.** The checking… badge has no spinner: its glyph is a static dashed ring. The owner's note mentions "the spinner in the badge"; adding one would be new motion, so it was left for the owner to decide.

**Owner's decisions after the report (2026-12-07):** the visual choices are accepted (live Status under the name on the Instance page and in the right column of the list; "Actions are off. Allow Actions"; "Actions wait for the check to finish."; the phone nav underline as it is). No spinner: the checking… badge keeps its still dashed ring; the earlier note about a spinner was mistaken, and DESIGN.md now says checking… has no motion. The minor items not applied and the unexplained test failure are carried to `.scratch/slice-2/notes.md`.

