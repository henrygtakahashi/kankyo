# Kankyō

- Language: English in code, docs, issues, commits and PRs.
- Non-negotiable principle: zero third parties (no analytics, CDN, Sentry or cloud builds).
- Secrets never in git, never in logs, never sent back to the browser.
- Initial context: `docs/initial-context.md`
- UI work: read PRODUCT.md before touching any component.
- Styling: Tailwind v4 + shadcn/ui on Base UI (never Radix); tokens live in DESIGN.md. Every UI component is in the CSP gallery (`apps/web/test/csp`), whose test must pass.
- All file and folder names in the repository use kebab-case (radio-group.tsx, use-theme.ts, session-hardening.test.ts, 0001-initial-schema.sql). This covers apps/web, apps/server, packages/core, apps/mobile, scripts, tests, migrations and docs. It applies to names of files and folders only: identifiers inside code and the database (table and column names stay snake_case, the SQL convention) are not affected. Files whose names are fixed by tools or convention keep them (README.md, CLAUDE.md, DESIGN.md, PRODUCT.md, GLOSSARY.md, Dockerfile, package.json, tsconfig.json, lockfiles and similar); ADR files keep their number prefix plus a kebab-case title. See ADR-0015.
- Code is organized by feature, in the frontend and in the server. Frontend: apps/web/src/features/<feature>/ holds that feature's components, hooks, API calls and tests together; shared code lives in apps/web/src/components/ (including the shadcn/Base UI components), apps/web/src/lib/ and similar. Server: apps/server/src/features/<feature>/ (for example auth, instances, integrations, widgets, actions, audit) holds that feature's routes, rules, database access, schemas and tests together; shared infrastructure (database, clock, crypto, configuration, the server factory) lives in apps/server/src/shared/. A feature imports another feature only through its public entry point (an index file), never its internals, and features must not form import cycles. Shared Zod schemas stay in packages/core. See ADR-0015.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Ticket order

Tickets are implemented strictly in the order of `.scratch/slice-1-pihole/ticket-order.md`. Never start a ticket until every ticket before it is done and merged. Never reorder, skip, split or merge tickets without my explicit approval; if you think the order should change, say so and wait. Each ticket is one task: do not start the next one in the same task.
