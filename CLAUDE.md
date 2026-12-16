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

## Ticket workflow

Tickets follow the `ticket-order.md` of the current slice, which is the latest `.scratch/slice-N/` folder with tickets not all done.

- Start a ticket only when I say "go" or "start the next ticket". The next ticket is the first one not done in `ticket-order.md`; every ticket before it must be done and merged. One ticket per task: never start the following ticket in the same task.
- Never reorder, skip, split or merge tickets, and never change a ticket's scope, without my explicit approval. If you think the order or scope should change, say so and wait.
- Read before starting: the ticket, the spec, `docs/adr/`, `GLOSSARY.md`, `PRODUCT.md`, `DESIGN.md`, `CLAUDE.md` and `docs/initial-context.md`.
- Use the tdd skill: write the test for each acceptance criterion first, then the code, one criterion at a time. Tests follow the agreed seams (HTTP API against the fake Pi-hole, component tests, database-level tests); component tests query by role and accessible name, never by CSS class.
- UI tickets: Impeccable for design and the Emil Kowalski skills for motion and interaction details; Tailwind v4 and shadcn/ui on Base UI per the ADRs, tokens from DESIGN.md. Ask me for visual decisions that are mine to make.
- Commit before any visual variant exploration, and commit in small steps with clear messages.
- Stay inside the ticket's scope and never contradict an ADR: if a decision needs to change, tell me and wait.
- Run the server build (tsc -b) before lint; linting the web app needs the server's built types.
- Before finishing: run the full tests, lint, typecheck and the production build; the CSP test must pass; mark the ticket done in `ticket-order.md`; merge into main locally.
- The repository is hosted at github.com/henrygtakahashi/kankyo (remote `origin`). Push `main` only when I ask.
- Final report: which criteria are done, what I must check by hand, and anything pending. Then stop and wait.
