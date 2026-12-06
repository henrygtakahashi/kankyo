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

**Status:** done. Through Caddy, the PC's checks passed (2026-12-06); the Mac and the phone are deferred by the owner's decision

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

Ticket 04's pending criterion points here. These need the owner's network, so each is either run and recorded or left for the owner. The steps for each are in `docs/deployment.md` ("Checks").

**2026-12-06, run by the owner from the PC.** The owner uses Kankyō only on the PC for now, and Caddy's `remote_ip` allowlist is the PC alone (`192.168.1.20`). **Login from the Mac and the phone is deferred by the owner's decision**, until those devices are added. For each one: add the WireGuard subnet `10.8.0.0/24` to Caddy's `remote_ip` allowlist, trust Caddy's root CA on the device, and set the Pi-hole as DNS in its WireGuard tunnel. Then run the deferred checks below.

- **Login through Caddy from another device:**
  - [x] **The PC** on the LAN opens `https://kankyo.home.arpa` in Firefox with Caddy's root trusted and no warning, and signs in. The container CSP test signed in through Caddy from the PC too: 3 of 3 passed (the policy headers, the login page, every signed-in page with no violation). It ran with `KANKYO_CONTAINER_USERNAME`, `KANKYO_CONTAINER_CA` and `NODE_USE_SYSTEM_CA=1`.
  - [ ] **The Mac and the phone** through WireGuard: deferred by the owner's decision (see above).
- **Only Caddy is trusted, and only Caddy reaches Kankyō:**
  - [x] Kankyō publishes no port: `curl http://192.168.1.2:3000` from the PC timed out.
  - [x] `KANKYO_TRUSTED_PROXIES` in the running container is `172.20.0.2`, Caddy's fixed address on `proxy` (checked with `printenv` and `docker inspect`). The `proxy` network holds only `caddy` (`172.20.0.2`) and `kankyo` (`172.20.0.3`), so no other container can reach Kankyō.
- **Each device keeps its own address:**
  - [x] Caddy's access log shows `remote_ip` and `client_ip` `192.168.1.20` for the PC, not a Docker address. The session cookie is logged as `REDACTED`.
  - [ ] The WireGuard addresses, and login rate limiting per device (wrong passwords from the phone, then a correct sign-in from the PC): deferred with the Mac and the phone.
- **Everything else is refused:**
  - [x] From the server itself (`192.168.1.2`, not on the allowlist), `curl --resolve kankyo.home.arpa:443:192.168.1.2 https://kankyo.home.arpa/` had its connection aborted (curl error 92, no HTTP status), while the PC's Firefox still opened Kankyō. Testing by IP address alone proves nothing: TLS fails before the allowlist is reached.
  - [x] No open port 443 on the home IP from the internet: the router has no port-forwarding rule for 443 (or 8443), and from the phone on mobile data with the tunnel off, `https://wg.example.com` (the home public IP) does not open.
