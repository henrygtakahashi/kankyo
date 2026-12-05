# 05: Replace Radix with Base UI (@base-ui/react) under the CSP

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the shadcn components move from Radix to their Base UI (`@base-ui/react`) versions, so every component Kankyō uses is known to work under ticket 04's strict CSP. Nothing changes visually.

- **Every Radix-based component is replaced** by its Base UI version. Checked on 2026-12-05: Radio Group, Button (Slot), Label and Card (Slot) import `radix-ui`; Input, Alert and Badge don't.
- **No visual change:** the look stays pixel-identical against the existing screenshots (every app screen and Board preview state, 1440px and 360px, both themes).
- **No Radix left:** the `radix-ui` package and every `@radix-ui/*` package are gone from the dependencies and the lockfile.
- **Base UI under the CSP:** `CSPProvider` with `disableStyleElements`. ScrollArea is not used, and neither is Select with `alignItemWithTrigger`. The Base UI version is pinned exactly.
- **ADR:** ADR-0014 is amended, or a new ADR written, with the result. The CLAUDE.md styling line is updated if needed.

**Position:** done after ticket 04 and before ticket 06 (`ticket-order.md`).

**Blocked by:** 04

**Status:** done

- [x] Every Radix-based shadcn component is replaced by its Base UI version; no file imports `radix-ui` or `@radix-ui/*`
- [x] All `@radix-ui` packages (and `radix-ui`) removed; `@base-ui/react` pinned to an exact version
- [x] `CSPProvider` with `disableStyleElements` wraps the app and the design preview; no ScrollArea, no Select with `alignItemWithTrigger`
- [x] Pixel-identical to the existing screenshots in both themes at 1440px and 360px, app and design preview
- [x] Every component used is tested under the real CSP header from ticket 04, with a test that fails on any CSP violation
- [x] Component tests query by role and accessible name, never by CSS class
- [x] ADR-0014 amended (or a new ADR) with the result; CLAUDE.md styling line updated if needed
- [x] All tests, lint, typecheck and the production build pass; merged into `main` locally (no push, no remote)

## Comments

- 2026-12-05: Done. Button and Radio Group use Base UI 1.9.0 (pinned), Card uses `useRender`, Label is a plain `<label>`; Input, Alert and Badge never used Radix. No Radix package is left in the dependencies or the lockfile (tested). `CSPProvider` with `disableStyleElements` wraps the app, the preview and the gallery. All 60 screenshots are pixel-identical to `main`'s. `apps/web/test/csp.test.ts` checks every component in headless Firefox under the server's real headers and fails on any violation; every screen and preview state also loads clean. ADR-0014 amended; CLAUDE.md's styling line names Base UI.
