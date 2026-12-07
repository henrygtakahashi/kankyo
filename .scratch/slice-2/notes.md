# Slice 2: notes carried in before its spec exists

- **Health at a glance (from ticket 12's critique, 2026-12-06):** the owner decided the Health indicator belongs to slice 2, since it needs at least two Instances. The critique found that the Board's answer to "is everything OK?" is its weakest element: the summary line ("5 Instances · 4 ok · 1 down · as of …") is 11px muted mono with no glyphs, "1 down" doesn't lead to the Widget that is down (on a phone it can be far below the fold), the tab title never changes ("Board · Kankyō"), and a change of Status is announced to no one. Proposed then, for the slice 2 spec to decide: a health line at label size with each non-ok count as its Status glyph and word, linking to the first Widget in that state; the health in the tab title ("1 down · Kankyō"); Status changes (not readings) in a polite live region. Full critique: `apps/web/.impeccable/critique/2026-12-06T06-13-57Z__src.md`.

- **Future polish list (from ticket 12's critique, 2026-12-06; not applied by the owner's decision, 2026-12-07):**
  - the login lede after an error;
  - Activity times without seconds;
  - "owner · web" repeated on every Activity entry;
  - the Activity lede promising sign-ins;
  - the Add Instance URL placeholder;
  - the emphasis on "Save anyway";
  - brass for disabled blocking;
  - disabled quiet buttons staying solid (unavailable buttons elsewhere turn dashed);
  - the pinned fingerprint shown twice on an Instance's page while comparing certificates.

- **Known flaky test (seen 2026-12-06, during ticket 12):** one full `npx vitest run` failed once in a browser test with `Error: unknown error: TypeError: right-hand side of 'in' should be an object, got null`, raised by Firefox over WebDriver BiDi (reported through `apps/web/test/support/firefox.ts`). The failing test's name was cut from the output, so which test it was is unknown. The browser tests passed on their own straight after, and seven full runs since were clean. At the time, leftover headless Firefoxes from a screenshot script were still running; they also caused a separate "Maximum number of active sessions" failure, since fixed by giving each test Firefox a free port from the system. Whether they caused this one too is not known. If it shows again, record the test's name and whether other Firefoxes were running.
