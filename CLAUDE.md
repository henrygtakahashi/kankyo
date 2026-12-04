# Kankyō

- Language: English in code, docs, issues, commits and PRs.
- Non-negotiable principle: zero third parties (no analytics, CDN, Sentry or cloud builds).
- Secrets never in git, never in logs, never sent back to the browser.
- Initial context: `docs/INITIAL_CONTEXT.md`
- UI work: read PRODUCT.md before touching any component.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
