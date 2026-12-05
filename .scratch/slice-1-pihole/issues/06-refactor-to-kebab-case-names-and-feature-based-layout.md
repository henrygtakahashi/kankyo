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

**Status:** done

- 2026-12-05: Done, in small commits on `slice-1/06-layout-refactor`, each passing the full tests, lint, typecheck and build. Where it differs from the proposal's wording, with the same result:
  - **Auth's own state moved to `AuthContext`** (`features/auth/context.ts`), extending the shared `AppContext`. The setup code and the login limiter were in `AppContext`, which would have made `shared/context.ts` import a feature. The server factory builds one object with both.
  - **Auth's routes are two routers**, `publicAuthRoutes` and `sessionRoutes`, not one `authRoutes`: `shared/app.ts` mounts `requireSession` between them, so route order and the session gate on unknown `/api` paths are unchanged.
  - **The API error helpers and the same-origin check** went to `shared/http/` (`api-error.ts`, `same-origin.ts`). Taking `apiError` out of `access.ts` also ended an `access` <-> `sessions` cycle the proposal didn't list.
  - **The server's tsconfigs:** `tsconfig.json` covers `src` with tests (editors, lint, typecheck) and emits nothing; `tsconfig.build.json`, used by `tsc -b`, leaves tests and `shared/testing/` out of `dist/`. The Vitest include already covered `apps/*/src`.
  - **`features/board`'s index** also exports the Widget's parts (`AgeLine`, `Reading`, `Readings`, `ReadingValue`, `StatusMark`), which the design preview's sample Widget uses.
  - **Migrations:** the version-1 test runs on a SQL dump of a database the pre-ticket code created (`shared/testing/fixtures/schema-version-1.sql`; `.gitignore` keeps `*.db` out of git). The build copies the `.sql` files into `apps/server/dist/` (`scripts/copy-migrations.mjs`); there is no Dockerfile yet, so the image picks them up from `dist/` when one is written.
  - 92 tests: the 90 existing ones, changed only in paths and imports, plus the two migration tests.

- [x] Every file and folder name follows ADR-0015's naming rule; the renames are `git mv`, so history follows each file
- [x] The web app and the server follow the feature layout in the proposal; features import each other only through their `index.ts`, shared code never imports from a feature, and there are no import cycles (the `AppContext` type cycle included)
- [x] Tests live next to the code they test; no test file or test helper is in any package's build output
- [x] Migrations are `.sql` files; the built output contains them (tested); a database created before this ticket, already at schema version 1, re-runs nothing (tested)
- [x] All 90 existing tests pass, unchanged except for paths and imports
- [x] Lint, typecheck and the production build are clean
- [x] The 60-screenshot comparison against `main` before this ticket stays pixel-identical (every app screen and preview state, 1440px and 360px, both themes and both forced themes)
- [x] The CSP test still passes
- [x] Merged into `main` locally (no push, no remote)
