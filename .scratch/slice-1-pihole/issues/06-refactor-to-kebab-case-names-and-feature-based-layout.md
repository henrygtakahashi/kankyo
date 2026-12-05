# 06: Refactor to kebab-case names and feature-based layout

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details. It is marked a UI ticket only because it touches web files; there are no visual decisions.

**What to build:** bring the existing code in line with ADR-0015 (kebab-case file names, feature-based layout), as a pure refactor. Nothing changes in behaviour or looks.

- **Scope:** exactly `.scratch/layout-refactor/proposal.md`, as amended by the owner's decisions 1 to 3 recorded at its top:
  - the kebab-case renames;
  - the web app's `features/auth` and `features/board`, with the theme switch in `components/` and `lib/` (there is no `theme` feature);
  - the server's `shared/` and `features/auth` and `features/web-app`, with an `index.ts` per feature;
  - the fix for the type-only import cycle (`AppContext` moved to `shared/context.ts`);
  - tests moved next to the code they test, with test files excluded from each package's build output;
  - migrations as `.sql` files (`0001-initial-schema.sql`), with a build step that copies them into the build output and the container image.
- **Pure refactor:** no behaviour change. Tests change only in their paths and imports, except the two new migration tests below.

**Position:** done after ticket 05 and before ticket 07 (`ticket-order.md`).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] Every file and folder name follows ADR-0015's naming rule; the renames are `git mv`, so history follows each file
- [ ] The web app and the server follow the feature layout in the proposal; features import each other only through their `index.ts`, shared code never imports from a feature, and there are no import cycles (the `AppContext` type cycle included)
- [ ] Tests live next to the code they test; no test file or test helper is in any package's build output
- [ ] Migrations are `.sql` files; the built output contains them (tested); a database created before this ticket, already at schema version 1, re-runs nothing (tested)
- [ ] All 90 existing tests pass, unchanged except for paths and imports
- [ ] Lint, typecheck and the production build are clean
- [ ] The 60-screenshot comparison against `main` before this ticket stays pixel-identical (every app screen and preview state, 1440px and 360px, both themes and both forced themes)
- [ ] The CSP test still passes
- [ ] Merged into `main` locally (no push, no remote)
