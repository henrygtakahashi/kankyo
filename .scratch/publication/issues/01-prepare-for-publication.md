# 01: Prepare for publication

**What to build:** get the repository ready to publish on GitHub and to post about on LinkedIn. Outside slice 2; next in the order after slice 1 (`.scratch/slice-1-pihole/ticket-order.md`), at the owner's request (2026-12-07).

**Blocked by:** slice 1 (done)

**Status:** done (2026-12-07)

- [x] Scan the whole git history (every commit, including `.scratch/`, `docs/`, fixtures and commit messages) for personal or homelab data: the owner's LAN and VPN addresses, the owner's public domain and any `wg.` subdomain, the homelab deployment's specifics, the owner's usernames, certificate fingerprints, Pi-hole domains, and anything that looks like a secret. Report what is found and where. History is not rewritten at this step.
- [x] Propose two options with their trade-offs: rewrite history (git filter-repo) or publish a fresh single-commit history; wait for the owner's choice.
- [x] After the owner's choice: replace the owner's homelab values in `docs/deployment.md` and other docs with generic placeholders.
- [x] A README: what it is, screenshots from the design preview, an architecture diagram, the security and privacy principles, the stack, how to run, slice 1's scope and what's next.
- [x] A LICENSE, chosen by the owner (asked first).
- [x] Clean screenshots from the design preview only (synthetic data): the Board in light and dark, a phone view, and the paused state.
- [x] No remote is added and nothing is pushed: the owner creates the remote after reviewing.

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

**Owner's decisions (2026-12-07):** rewrite the history with git filter-repo in a fresh clone outside the private repository, which stays untouched; this clone becomes the working repository. Remove `.agents/` and `.claude/` (except the root `CLAUDE.md`) from every commit and gitignore them; keep `skills-lock.json`, since it holds only skill names, sources, commits, repo-relative paths and hashes. License: MIT, "Copyright (c) 2026 Henry Takahashi".

**Rewrite.** One filter-repo pass replaced the owner's homelab values in every blob and commit message with generic placeholders consistent with the docs:
- the server's address became `192.168.1.2` and the PC's `192.168.1.20`;
- the VPN subnet became `10.8.0.0/24`;
- the proxy network became `172.20.0.x`, with Caddy at `172.20.0.2`, the docs' example address;
- the owner's domain became `example.com`;
- the sample user became `owner`;
- the sample services became `home.arpa` names;
- the sample timezone became `UTC`.

It removed `.agents/` and `.claude/` from every commit. The merged ticket branches were deleted from the clone, leaving only `main`, with no remote. A rescan of every blob, commit message and identity found nothing personal: no old addresses, domain, usernames, location, fingerprints, keys or tokens. The only commit hash cited anywhere was updated from the commit map. Full tests, lint, typecheck and build passed in the clone.

**Publication files.**
- `docs/deployment.md`: "Where things stand" is now a neutral one-device example, and a new section explains how to update a server whose clone came from a different history: re-clone from a new bundle. The data and keys folders are unaffected.
- Screenshots from the design preview only, with synthetic data and the preview's control strip hidden, in `docs/screenshots/`: the Board in light and dark at 1440 px, the phone view at 390 px, and the paused Pi-hole Widget.
- `README.md`: what it is, the screenshots (captioned that only the Pi-hole Widget ships in slice 1), the security and privacy principles with their ADRs, an architecture diagram (Mermaid), the stack, how to run, slice 1's scope, what's next, and credits for the agent skill sets.
- `LICENSE`: MIT.

