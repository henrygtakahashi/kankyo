# Layout refactor proposal (ADR-0015)

**Status:** approved by the owner on 2026-12-05, amended by their decisions 1 to 3 (below), as the scope of ticket 06 (`.scratch/slice-1-pihole/issues/06-refactor-to-kebab-case-names-and-feature-based-layout.md`). Applied in ticket 06 on 2026-12-05; the ticket records where the result differs from this wording.

**Owner's decisions (2026-12-05):**
1. `ORDER.md` became `ticket-order.md` and `docs/INITIAL_CONTEXT.md` became `docs/initial-context.md`, with every reference updated. Done on `main` before ticket 06, so they are not part of it.
2. The theme switch is shared UI, not a feature: it goes to `components/` and `lib/`, and shared code never imports from a feature. There is no `theme` feature folder.
3. Migrations become `.sql` files (`0001-initial-schema.sql`), copied into the build output and the container image by a build step, with a test that the built output contains them. The schema version already recorded in existing databases keeps them from re-running.

Taken from the repository at the commit that added ADR-0015. Files that only move keep their content; imports change to follow them. Every move is a `git mv`, so history follows the file.

## 1. File and folder names that break the kebab-case rule

Exempt, so not listed: `README.md`, `CLAUDE.md`, `DESIGN.md`, `PRODUCT.md`, `GLOSSARY.md`, `package.json`, `tsconfig.json`, `components.json`, `package-lock.json`, dot-folders (`.scratch`, `.impeccable`, `.agents`, `.claude`), and skills vendored under `.agents/skills/` and `.claude/skills/`. A skill's `SKILL.md` and the files it names (`AGENTS.md`, `RECIPES.md`, `rules/_template.md` and so on) are fixed by the skill tooling, and editing vendored skills makes them harder to update.

| Today | Kebab-case name | Note |
|---|---|---|
| `apps/web/src/board/Board.tsx` | `board.tsx` | moved in section 2 |
| `apps/web/src/board/PiholeWidget.tsx` | `pihole-widget.tsx` | moved in section 2 |
| `apps/web/src/board/PiholeWidget.test.tsx` | `pihole-widget.test.tsx` | moved in section 2 |
| `apps/web/src/board/LogOutEverywhere.tsx` | `log-out-everywhere.tsx` | moved in section 2 |
| `apps/web/src/board/LogOutEverywhere.test.tsx` | `log-out-everywhere.test.tsx` | moved in section 2 |
| `apps/web/src/pages/BoardPage.tsx` | `board-page.tsx` | moved in section 2 |
| `apps/web/src/pages/LoginPage.tsx` | `login-page.tsx` | moved in section 2 |
| `apps/web/src/pages/SetupPage.tsx` | `setup-page.tsx` | moved in section 2 |
| `apps/web/src/theme/ThemeSwitch.tsx` | `theme-switch.tsx` | moved in section 2 |
| `apps/web/src/theme/ThemeSwitch.test.tsx` | `theme-switch.test.tsx` | moved in section 2 |
| `apps/web/preview/SampleWidget.tsx` | `apps/web/preview/sample-widget.tsx` | |
| `docs/INITIAL_CONTEXT.md` | `docs/initial-context.md` | done before ticket 06 (decision 1) |
| `.scratch/slice-1-pihole/ORDER.md` | `.scratch/slice-1-pihole/ticket-order.md` | done before ticket 06 (decision 1) |

No folder name breaks the rule. Everything else (server, core, tests, docs, ADRs, tickets) is already kebab-case.

## 2. Frontend: feature layout

Today `apps/web/src` is split by kind (`pages/`, `board/`, `theme/`, a shared `ui.tsx`), not by feature. Target:

```
apps/web/src/
  main.tsx, router.tsx, providers.tsx, providers.test.tsx, index.css   (app entry: stay)
  components/ui/*                      (shadcn/Base UI: stay)
  components/page-foot.tsx             (PageFoot, from ui.tsx)
  components/lockup.tsx                (Lockup, from ui.tsx)
  components/theme-switch.tsx, components/theme-switch.test.tsx   (from theme/ThemeSwitch*.tsx; decision 2)
  lib/utils.ts, lib/utils.test.ts      (stay)
  lib/theme.ts, lib/theme-boot.test.ts (from theme/theme.ts and theme/boot.test.ts; decision 2)
  lib/api.ts, lib/api.test.ts          (from src/api.ts, src/api.test.ts)
  lib/copy.ts                          (from src/copy.ts)
  features/auth/
    index.ts                           (exports SetupPage, LoginPage, LogOutEverywhere)
    setup-page.tsx, login-page.tsx     (from pages/)
    access-frame.tsx                   (AccessFrame, AccessStep, AccessTitle, Lede, AccessForm,
                                        Field, Alert, SubmitButton, withCommand, from ui.tsx)
    log-out-everywhere.tsx, log-out-everywhere.test.tsx   (from board/)
  features/board/
    index.ts                           (exports BoardPage, Board, ShellBar, PiholeWidget, view types)
    board-page.tsx                     (from pages/BoardPage.tsx)
    board.tsx, pihole-widget.tsx, pihole-widget.test.tsx, format.ts, view.ts   (from board/)
```

- **`ui.tsx` is split in two, not just moved.** Its access-screen parts belong to `auth`. `Lockup` and `PageFoot` are used by both `auth` and `board`, so they go to `components/`.
- **`LogOutEverywhere` moves from `board/` to `features/auth/`.** It is an auth action that happens to sit in the Board's foot. `board-page.tsx` imports it from `features/auth` (its index).
- **`zod-csp.test.ts`** moves to `apps/web/test/zod-csp.test.ts`, next to the other app-wide checks (`csp.test.ts`, `dependencies.test.ts`). `apps/web/test/` stays as the place for checks that cover the whole app, not one feature.
- **`copy.ts`** goes to `lib/` as one file. Splitting it per feature is possible later, but not needed for the rule.
- **The design preview** (`apps/web/preview/`) imports `features/board` and `components/` through their entry points.

**Theme (decision 2):** the theme switch is shared UI, so `components/page-foot.tsx` renders `components/theme-switch.tsx`, and the theme state and storage live in `lib/theme.ts`. `public/theme.js`, the boot script, stays where it is. Shared code (`components/`, `lib/`) never imports from `features/`.

After the moves, the only feature dependency is `board -> auth` (through `features/auth/index.ts`). There are no cycles.

## 3. Server: feature layout

Today `apps/server/src` is flat and `apps/server/test/` holds every test. Proposed:

```
apps/server/src/
  main.ts, index.ts                    (entry points: stay)
  shared/
    context.ts                         (AppContext, now in app.ts)
    app.ts                             (route table + onError, from app.ts; composes features via their index)
    kankyo.ts                          (server factory, from kankyo.ts)
    clock.ts, ids.ts, logger.ts        (stay as they are, moved)
    database.ts                        (from database.ts)
    migrations/0001-initial-schema.sql (see section 4) + migrations.ts loader
    master-key.ts                      (crypto)
    http/security-headers.ts           (from security-headers.ts)
    http/same-origin.ts                (sameOriginOnly, now in app.ts)
    http/security-headers.test.ts, http/request-protection.test.ts   (from test/)
    secrets-in-logs.test.ts            (from test/)
    testing/harness.ts                 (from test/support/harness.ts)
  features/
    auth/
      index.ts                         (exports authRoutes, requireSession, currentSession, hasUser, LoginLimiter, clientAddressResolver, generateSetupCode)
      routes.ts                        (setup, login, logout, /me, sessions/others: from access.ts and app.ts)
      sessions.ts, passwords.ts, setup-code.ts, rate-limit.ts, client-address.ts
      first-run.test.ts, sessions.test.ts, rate-limit.test.ts   (from test/)
    web-app/
      index.ts                         (exports pageRoutes)
      pages.ts, pages.test.ts          (from pages.ts, test/pages.test.ts)
```

- **`access.ts` becomes `features/auth/routes.ts`.** The logout, `/me` and `sessions/others` handlers move there out of `app.ts`, so `app.ts` keeps only the composition.
- **`AppContext` moves to `shared/context.ts`.** Today `access.ts`, `sessions.ts` and `pages.ts` import its type from `app.ts`, which imports them back: a type-level cycle. Moving the type ends it.
- **`client-address.ts` stays inside `auth`.** Login rate limiting is its only user. If another feature needs the client address, it moves to `shared/http/`.
- **`web-app`** serves the built web app and gates pages on a session. It imports `auth` through its index (`hasUser`, `currentSession`).
- **Tests move next to their code, inside `src/`.** `apps/server/tsconfig.json` must then exclude `**/*.test.ts` and `shared/testing/` from `tsc -b`, so `dist/` stays free of tests. `apps/server/test/tsconfig.json` becomes a `tsconfig.test.json` that includes them for typechecking, and the root `vitest.config.ts` include pattern changes to `apps/*/src/**/*.test.ts`. `apps/server/test/` is then removed.
- Features later tickets add (`instances`, `integrations`, `widgets`, `actions`, `audit`) start in `features/` directly.

`packages/core` already fits: shared Zod schemas, with nothing feature-specific. No change.

## 4. Database migrations (decision 3)

Today there is one migration, written inline as the first entry of the array in `apps/server/src/migrations.ts`. Its number is its position plus one, recorded in `PRAGMA user_version`. It becomes a file:

| Today | File |
|---|---|
| `migrations[0]` ("0001: access … and general settings": `users`, `sessions`, `settings`) | `apps/server/src/shared/migrations/0001-initial-schema.sql` |

- **The loader** reads the `NNNN-*.sql` files in number order and applies those above `user_version`, as the array works today. The number in the file name is the version. A database already at version 1 stays at version 1 and nothing re-runs; a test boots on a database created by today's code and checks exactly that.
- **The SQL moves unchanged.** A shipped migration is never edited.
- **Build:** a build step copies the `.sql` files into the server's `dist/`, next to the compiled loader, and so into the container image. A test checks that the built output contains every migration file.
- Later migrations follow the pattern, for example `0002-instances-and-credentials.sql`.

## 5. Smallest set, in order

1. Server: add `shared/context.ts` and break the `app.ts` type cycle. Move files into `shared/` and `features/auth/` and `features/web-app/`, with an `index.ts` per feature. Move tests next to their code, then update the tsconfigs and the Vitest include. Migrations to `.sql` files with the build copy and its test.
2. Frontend: split `ui.tsx`, then `git mv` into `features/auth`, `features/board`, `components/` and `lib/` with kebab-case names. Add one `index.ts` per feature, and update imports in `router.tsx`, the preview and the CSP gallery.
3. Names: rename `preview/SampleWidget.tsx` to `preview/sample-widget.tsx`. (`ticket-order.md` and `docs/initial-context.md` were renamed before ticket 06.)
4. Check: all tests, lint, typecheck, build, and the 60-screenshot pixel diff against `main` (expected: identical) and the CSP test.
