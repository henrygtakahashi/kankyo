# 09: UI critique and polish

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** a critique and polish pass over every slice 1 screen (first run, login, Board, Instance setup and settings, activity page), using Impeccable with Playwright MCP, against the design context from ticket 00. The checks below are manual and recorded here; they aren't automated tests.

**Blocked by:** 00, 04, 08

**Status:** ready-for-agent

- [ ] Impeccable critique run on each screen and its material fixes applied
- [ ] Manual check: keyboard navigation through the Board and its Actions, and through every form
- [ ] Manual check: the Board stacks into a single column on narrow screens, in reading order
- [ ] Manual check: every status badge state (enabled, disabled, paused with time remaining, unknown) and every Widget state (ok, down, invalid password, checking…, placeholders)
- [ ] Manual check (from ticket 02): with the Playwright MCP, load the setup, login and Board pages in a real browser with the device set to dark and then light, and confirm there is no flash of the wrong theme on a hard reload, for each of System, Light and Dark
- [ ] Manual check (from ticket 02): with System chosen, switching the device between light and dark updates an open page without a reload
- [ ] Results of the manual checks recorded in this ticket
