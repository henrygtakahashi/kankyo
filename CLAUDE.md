# Kankyō

- Language: English in code, docs, issues, commits and PRs.
- Non-negotiable principle: zero third parties (no analytics, CDN, Sentry or cloud builds).
- Secrets never in git, never in logs, never sent back to the browser.
- Initial context: `docs/INITIAL_CONTEXT.md`
- UI work: read PRODUCT.md before touching any component.
- Styling: Tailwind v4 + shadcn/ui on Base UI (never Radix); tokens live in DESIGN.md. Every UI component is in the CSP gallery (`apps/web/test/csp`), whose test must pass.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Ticket order

Tickets are implemented strictly in the order of `.scratch/slice-1-pihole/ORDER.md`. Never start a ticket until every ticket before it is done and merged. Never reorder, skip, split or merge tickets without my explicit approval; if you think the order should change, say so and wait. Each ticket is one task: do not start the next one in the same task.
