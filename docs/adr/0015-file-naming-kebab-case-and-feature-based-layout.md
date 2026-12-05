# File naming (kebab-case) and feature-based layout

Every file and folder name in the repository is kebab-case (`radio-group.tsx`, `use-theme.ts`, `session-hardening.test.ts`, `0001-initial-schema.sql`), across `apps/web`, `apps/server`, `packages/core`, `apps/mobile`, scripts, tests, migrations and docs. The rule covers names of files and folders only. Identifiers inside code are unaffected, and so are database names: tables and columns stay snake_case, the SQL convention. Files whose names are fixed by a tool or a convention keep them: `README.md`, `CLAUDE.md`, `DESIGN.md`, `PRODUCT.md`, `GLOSSARY.md`, `Dockerfile`, `package.json`, `tsconfig.json`, lockfiles and similar, and skills vendored under `.agents/` and `.claude/` with their `SKILL.md` and the files it names. ADR files keep their number prefix, then a kebab-case title.

Code is organized by feature, in the frontend and in the server:
- **Frontend:** `apps/web/src/features/<feature>/` holds that feature's components, hooks, API calls and tests together. Shared code lives in `apps/web/src/components/` (including the shadcn/Base UI components), `apps/web/src/lib/` and similar.
- **Server:** `apps/server/src/features/<feature>/` (for example `auth`, `instances`, `integrations`, `widgets`, `actions`, `audit`) holds that feature's routes, rules, database access, schemas and tests together. Shared infrastructure (database, clock, crypto, configuration, the server factory) lives in `apps/server/src/shared/`.
- **Boundaries:** a feature imports another feature only through its public entry point (an `index` file), never its internals, and features never form an import cycle.
- **Shared Zod schemas** stay in `packages/core`, the contract between the server and its clients.

## Why

- **One naming style everywhere.** shadcn generates kebab-case files (`radio-group.tsx`), so kebab-case matches the files the project already copies in. A single style means nobody has to guess a file's name. Kebab-case also avoids case-only renames, which case-insensitive filesystems (macOS, Windows) handle badly in git.
- **A ticket touches one folder.** Tickets are vertical slices. With each feature's code and tests together, a ticket's change lives mostly in one feature folder, and a reviewer reads one place instead of following layers across the tree.
- **Visible boundaries.** An `index` file per feature is that feature's public interface. What it doesn't export is internal and free to change.

## Consequences

- From ticket 06 on, every new file and folder follows both rules.
- The existing layout predates the rules. Ticket 06 brings it in line as a pure refactor, with the scope in `.scratch/layout-refactor/proposal.md` as amended by the owner's decisions. `ORDER.md` and `docs/INITIAL_CONTEXT.md` were renamed to `ticket-order.md` and `docs/initial-context.md` before it.
- Tests live next to the code they test, inside `src/`. Each package's build must therefore exclude `*.test.ts(x)` and test helpers from its output.
- Code that composes features (the server factory and the route table, the web app's router) imports each feature through its `index`. Otherwise shared code (`components/`, `lib/`, `shared/`) never imports from a feature. The theme switch is shared UI, in `components/` and `lib/`, not a feature.
- Migrations are files named `NNNN-kebab-title.sql`, starting with `0001-initial-schema.sql`, copied into the build output and the container image by a build step. The number is the schema version (`PRAGMA user_version`), so a database that already recorded a version re-runs nothing.
