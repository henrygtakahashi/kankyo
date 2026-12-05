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

**Status:** ready-for-agent

- [ ] A Dockerfile and a compose file for the single container, built locally
- [ ] The base image is pinned by version and digest, and `docs/deployment.md` says how and when the owner updates it
- [ ] The container runs as a non-root user with a read-only root filesystem; only `/data` and `/keys` are writable
- [ ] `/data` (database, backed up) and `/keys` (master key, mode `0600`, not backed up) are volumes
- [ ] The whole `apps/server/dist/` folder is copied into the image, so the `.sql` migrations are included
- [ ] No Docker secrets and no credentials in environment variables
- [ ] `KANKYO_ORIGIN`, `HOST` and `KANKYO_TRUSTED_PROXIES` are documented
- [ ] No published port: Caddy reaches the container on the `proxy` network
- [ ] The container starts, and a first run creates the owner (setup code from the container log)
- [ ] Data survives a container restart (the owner can still log in)
- [ ] The CSP test passes against the container
- [ ] Every check in "Checks through Caddy" below (ticket 04's pending criterion) is completed and recorded here, or explicitly left for the owner, unticked, with the steps to run it
- [ ] Merged into `main` locally (no push, no remote)

## Checks through Caddy

Ticket 04's pending criterion points here. These need the owner's network, so each is either run and recorded or left for the owner. The steps for each are in `docs/deployment.md` ("Checks").

- [ ] **Login through Caddy from another device:** the PC on the LAN, and the Mac and the phone through WireGuard, open the private name over HTTPS with Caddy's internal CA trusted (no certificate warning), and signing in works from each.
- [ ] **Only Caddy is trusted, and only Caddy reaches Kankyō:** `KANKYO_TRUSTED_PROXIES` is the single address of Caddy on the `proxy` network (or the narrowest range containing only Caddy), and no other container on `proxy` can reach Kankyō directly.
- [ ] **Each device keeps its own address:** Caddy's access log shows each device's own LAN or WireGuard address, not a Docker gateway or the WireGuard server's address (the WireGuard MASQUERADE check). So the `remote_ip` allowlist works, and login rate limiting counts per device: a few wrong passwords from the phone, then a correct sign-in from the PC, works.
- [ ] **Everything else is refused:** a request from outside the allowed subnets (home LAN and WireGuard) is refused by Caddy, and the home IP has no open port 443 from the internet.
