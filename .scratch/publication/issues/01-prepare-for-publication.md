# 01: Prepare for publication

**What to build:** get the repository ready to publish on GitHub and to post about on LinkedIn. Outside slice 2; next in the order after slice 1 (`.scratch/slice-1-pihole/ticket-order.md`), at the owner's request (2026-12-07).

**Blocked by:** slice 1 (done)

**Status:** ready-for-agent

- [ ] Scan the whole git history (every commit, including `.scratch/`, `docs/`, fixtures and commit messages) for personal or homelab data: the owner's LAN and VPN addresses, the owner's public domain and any `wg.` subdomain, the homelab deployment's specifics, the owner's usernames, certificate fingerprints, Pi-hole domains, and anything that looks like a secret. Report what is found and where. History is not rewritten at this step.
- [ ] Propose two options with their trade-offs: rewrite history (git filter-repo) or publish a fresh single-commit history; wait for the owner's choice.
- [ ] After the owner's choice: replace the owner's homelab values in `docs/deployment.md` and other docs with generic placeholders.
- [ ] A README: what it is, screenshots from the design preview, an architecture diagram, the security and privacy principles, the stack, how to run, slice 1's scope and what's next.
- [ ] A LICENSE, chosen by the owner (asked first).
- [ ] Clean screenshots from the design preview only (synthetic data): the Board in light and dark, a phone view, and the paused state.
- [ ] No remote is added and nothing is pushed: the owner creates the remote after reviewing.
