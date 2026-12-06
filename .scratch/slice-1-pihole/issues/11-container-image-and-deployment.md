# 11: Container image and deployment

**What to build:** the single Kankyō container described in `docs/initial-context.md` and `docs/deployment.md`, built from a Dockerfile and run with a compose file, reached only through Caddy.

- **Image:** built locally from the repository (no cloud builds, no registry pulls beyond the base image). It contains the whole `apps/server/dist/` folder, so the `.sql` migrations ship with the compiled code, plus `apps/web/dist/` and the production dependencies.
- **Base image:** pinned by version and digest (`image:tag@sha256:…`), never a floating tag. `docs/deployment.md` says how and when the owner updates it: how to find the new version and its digest, check and rebuild, and on what occasions (for example security releases of the base image or Node).
- **Hardening (ADR-0010):** runs as a non-root user, with a read-only root filesystem except `/data` and `/keys`, and no extra privileges.
- **Volumes (ADR-0007):** `/data` holds the SQLite database and is backed up; `/keys` holds the master key, written with mode `0600`, and is not backed up.
- **No published port:** the container joins the external `proxy` network, and Caddy reaches it there (ADR-0013).
- **Configuration:** `KANKYO_ORIGIN`, `HOST` and `KANKYO_TRUSTED_PROXIES` are documented (compose file and `docs/deployment.md`). No Docker secrets and no credentials in environment variables: the master key is generated in `/keys` and every Credential is stored encrypted in the database.

**Position:** done after ticket 10 and before ticket 12 (`ticket-order.md`).

**Blocked by:** 10

**Status:** done, except the checks through Caddy, which need the owner's network

- 2026-12-05: Built on `slice-1/11-container`. Decisions and differences worth knowing:
  - **Checked with Podman, not Docker.** This development machine has Podman 6.2.1 (rootless) and no Docker. It built the `Dockerfile` as it is and ran the container with the same settings `compose.yaml` gives (`--user 1000:1000 --read-only --cap-drop ALL --security-opt no-new-privileges`, the two volumes). `compose.yaml` itself was parsed, not run: there is no compose tool here. The first `docker compose up -d --build` on the homelab is its real run.
  - **Base image:** `node:24.22.3-bookworm-slim`, the same Node as development, pinned by the digest of its multi-architecture index (amd64 and arm64), so the pin holds whatever the homelab's CPU is. `docs/deployment.md` says when to update it (Node 24 security releases, Debian security rebuilds, otherwise about monthly; a new Node major is a ticket) and how, step by step.
  - **Image:** three stages. The build stage runs `npm ci` and `npm run build`. The deps stage installs the server's production dependencies only (`hono`, `@hono/node-server`, `@hono/zod-validator`, `zod` and the core). The final stage copies the whole `apps/server/dist` (the four migrations are there), `packages/core/dist`, `apps/web/dist` and those dependencies, nothing else: no sources, tests, dev tools, `.env*`, `data` or `keys` (`.dockerignore` keeps them out of the build context too). It runs as the image's `node` user (uid 1000). About 250 MB.
  - **Read-only, checked:** inside the running container only `/data` and `/keys` accept a write; `/`, `/app`, `/tmp`, `/var/tmp`, `/home/node` and `/dev/shm` refuse. Under Podman this needs `--read-only-tmpfs=false`, as Podman otherwise mounts a writable `/tmp`; Docker's `read_only: true` has no such default. Kankyō needs no `/tmp`.
  - **Volumes:** bind mounts of `/srv/kankyo/data` and `/srv/kankyo/keys` by default, changeable through `KANKYO_DATA_PATH` and `KANKYO_KEYS_PATH`. A bind mount keeps the host folder's mode, so the first-start steps create `/keys` as `0700` for uid 1000. The master key was written `0600` inside it.
  - **No published port:** the container ran on a network of its own with no port; `podman port` listed none, and another container on that network reached `http://kankyo:3000/login` by name, with the CSP header.
  - **Configuration:** `HOST`, `KANKYO_ORIGIN` and `KANKYO_TRUSTED_PROXIES` are set and explained in `compose.yaml` and in a table in `docs/deployment.md`. No Docker secrets, and nothing secret in the environment.
  - **Tests:**
    - `apps/server/test/container-config.test.ts` reads the `Dockerfile`, `compose.yaml` and `.dockerignore`: the digest pin on every stage, `USER node`, the whole dist copied, the volumes, the build context free of secrets and data, no `ports:`, the `proxy` network, read-only, uid 1000, every capability dropped, no new privileges, the three settings, and no credential or secret. Six deliberate breaks were each caught (a floating tag, root, only `.js` copied, a published port, a writable root, a password in the environment). To lint it, the server's `tsconfig.json` now includes `test` as well as `src`; the build still uses `tsconfig.build.json`.
    - `apps/web/test/container-csp.test.ts`, opt-in like the Pi-hole contract test: with `KANKYO_CONTAINER_URL` it checks the container sends the same CSP as development, and that the login page renders in Firefox with no violation; with `KANKYO_CONTAINER_PASSWORD` too, also the Board, Instances, Add Instance and Activity. It passed against the container. It is skipped in the normal run.
  - **Seen running:** first start printed the setup code in the log; setup created the owner; login worked; the password never appeared in the log. After a restart, and again after removing the container and starting a new one on the same volumes, the owner could still log in, the old session still held, and the setup code was not printed again.

- 2026-12-06: Deployed by the owner on the homelab, from a git bundle, with `docker compose up -d --build`; it answers at `https://kankyo.home.arpa` with Caddy's certificate trusted. The container CSP test needed Caddy's root in its fresh Firefox profile and in Node: `KANKYO_CONTAINER_CA` and `NODE_USE_SYSTEM_CA=1`, added on `fix/container-csp-ca` (merged). The owner then ran it signed in, and it passed.

- [x] A Dockerfile and a compose file for the single container, built locally
- [x] The base image is pinned by version and digest, and `docs/deployment.md` says how and when the owner updates it
- [x] The container runs as a non-root user with a read-only root filesystem; only `/data` and `/keys` are writable
- [x] `/data` (database, backed up) and `/keys` (master key, mode `0600`, not backed up) are volumes
- [x] The whole `apps/server/dist/` folder is copied into the image, so the `.sql` migrations are included
- [x] No Docker secrets and no credentials in environment variables
- [x] `KANKYO_ORIGIN`, `HOST` and `KANKYO_TRUSTED_PROXIES` are documented
- [x] No published port: Caddy reaches the container on the `proxy` network (Caddy itself is in the checks below)
- [x] The container starts, and a first run creates the owner (setup code from the container log)
- [x] Data survives a container restart (the owner can still log in)
- [x] The CSP test passes against the container (locally under Podman, and on 2026-12-06 by the owner against the deployed `https://kankyo.home.arpa`, signed-in pages included: 3 of 3)
- [x] Every check in "Checks through Caddy" below (ticket 04's pending criterion) is completed and recorded here, or explicitly left for the owner, unticked, with the steps to run it: **all four are left for the owner**, with their steps in `docs/deployment.md` ("First start" and "Checks")
- [x] Merged into `main` locally (no push, no remote)

## Checks through Caddy

Ticket 04's pending criterion points here. These need the owner's network, so each is either run and recorded or left for the owner. **All four wait for the owner** (2026-12-05): this machine has no Caddy, no WireGuard and no route to the homelab's `proxy` network. The steps for each are in `docs/deployment.md` ("Checks").

- [ ] **Login through Caddy from another device:** the PC on the LAN, and the Mac and the phone through WireGuard, open the private name over HTTPS with Caddy's internal CA trusted (no certificate warning), and signing in works from each.
- [ ] **Only Caddy is trusted, and only Caddy reaches Kankyō:** `KANKYO_TRUSTED_PROXIES` is the single address of Caddy on the `proxy` network (or the narrowest range containing only Caddy), and no other container on `proxy` can reach Kankyō directly.
- [ ] **Each device keeps its own address:** Caddy's access log shows each device's own LAN or WireGuard address, not a Docker gateway or the WireGuard server's address (the WireGuard MASQUERADE check). So the `remote_ip` allowlist works, and login rate limiting counts per device: a few wrong passwords from the phone, then a correct sign-in from the PC, works.
- [ ] **Everything else is refused:** a request from outside the allowed subnets (home LAN and WireGuard) is refused by Caddy, and the home IP has no open port 443 from the internet.
