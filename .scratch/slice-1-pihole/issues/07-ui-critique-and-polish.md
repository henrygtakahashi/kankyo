# 07: UI critique and polish

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** a critique and polish pass over every slice 1 screen (first run, login, Board, Instance setup and settings, activity page), using Impeccable with Playwright MCP, against the design context from ticket 00. The checks below are manual and recorded here; they aren't automated tests.

**Blocked by:** 00, 02, 06

**Status:** ready-for-agent

- [ ] Impeccable critique run on each screen and its material fixes applied
- [ ] Manual check: keyboard navigation through the Board and its Actions, and through every form
- [ ] Manual check: the Board stacks into a single column on narrow screens, in reading order
- [ ] Manual check: every status badge state (enabled, disabled, paused with time remaining, unknown) and every Widget state (ok, down, invalid password, checking…, placeholders)
- [ ] Results of the manual checks recorded in this ticket
