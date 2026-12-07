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

## Comments

**History scan (2026-12-07).** Every blob reachable from every ref (110 commits), every commit message, and every author and committer identity. The values themselves are deliberately not repeated here.

- **Personal homelab data:**
  - the server's LAN address: `.scratch/slice-1-pihole/spec.md`, issues 06/08/09/10/11 (06, 08 and 09 under older names, now only in history), `docs/deployment.md`, `docs/references/kankyo-schema.sql`, and the usage comments in `contract.test.ts` and `record-fixtures.ts`;
  - the PC's LAN address, the VPN subnet and the proxy network's addresses: issue 11 and `docs/deployment.md`;
  - the owner's public domain and its `wg.` subdomain: issue 11 only;
  - the owner's first name as the sample username: `docs/references/kankyo-schema.sql`;
  - the sample rows in that file also list the homelab's other services and ports.
- **Generic, not personal:**
  - `kankyo.home.arpa` (RFC 8375 special-use name) as the example origin in `compose.yaml`, `main.ts`, `shared/kankyo.ts`, ADR-0013 and `container-csp.test.ts`;
  - `pihole.home.arpa` and `192.168.1.2` as form placeholders;
  - test-only addresses in the rate-limit and fixture-hygiene tests;
  - Docker's default `172.20.0.2` in `compose.yaml`.
- **Clean:**
  - no private keys, certificates, certificate fingerprints, SIDs, tokens or real passwords; the password-like strings are test constants;
  - no Pi-hole query domains: the recorded fixtures hold only aggregate counts, with the SID and CSRF already replaced;
  - no binary files;
  - commit messages hold no addresses, domains or usernames;
  - every commit is authored with a GitHub noreply address.
- **Third-party content:** `.agents/skills/` (192 files) and `.claude/` (93 files, Impeccable's agents and skills), plus `skills-lock.json`, are installed tool skills by other authors, tracked in git.
- **Commit hashes cited in the repository:** none in the ticket records, docs or commit messages. The only one was the example in an earlier version of this note, updated from the commit map after the rewrite (`bc1921a`, the merge of `fix/container-csp-ca`).
