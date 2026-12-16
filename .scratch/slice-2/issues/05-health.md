# 05: Health

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the answer to "is everything OK?" across every Instance: the Board's header line, the tab title and a polite live region, as proposed by slice 1's ticket 12 critique. Not a Widget. See the spec, "Ticket 05".

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] The header line counts Instances and each non-ok Status with its glyph and word, each count linking to the first Widget in that state; `unknown` (checking…) appears only here
- [ ] The tab title is "‹count› ‹state› · Kankyō" for `down` and `auth_error`, and "Board · Kankyō" when nothing is wrong
- [ ] A polite live region announces Status changes to or from `down` and `auth_error`, never readings and never `unknown`
- [ ] Every Instance counts alike, whatever its App
