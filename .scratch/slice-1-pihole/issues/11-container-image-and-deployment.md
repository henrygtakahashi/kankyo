# 11: Container image and deployment

**What to build:** the single Kankyō container described in `docs/initial-context.md` and `docs/deployment.md`, built from a Dockerfile and run with a compose file, reached only through Caddy.

- **Image:** built locally from the repository (no cloud builds, no registry pulls beyond the base image). It contains the whole `apps/server/dist/` folder, so the `.sql` migrations ship with the compiled code, plus `apps/web/dist/` and the production dependencies.
- **Hardening (ADR-0010):** runs as a non-root user, with a read-only root filesystem except `/data` and `/keys`, and no extra privileges.
- **Volumes (ADR-0007):** `/data` holds the SQLite database and is backed up; `/keys` holds the master key, written with mode `0600`, and is not backed up.
- **No published port:** the container joins the external `proxy` network, and Caddy reaches it there (ADR-0013).
- **Configuration:** `KANKYO_ORIGIN`, `HOST` and `KANKYO_TRUSTED_PROXIES` are documented (compose file and `docs/deployment.md`). No Docker secrets and no credentials in environment variables: the master key is generated in `/keys` and every Credential is stored encrypted in the database.

**Position:** done after ticket 10 and before ticket 12 (`ticket-order.md`).

**Blocked by:** 10

**Status:** ready-for-agent

- [ ] A Dockerfile and a compose file for the single container, built locally
- [ ] The container runs as a non-root user with a read-only root filesystem; only `/data` and `/keys` are writable
- [ ] `/data` (database, backed up) and `/keys` (master key, mode `0600`, not backed up) are volumes
- [ ] The whole `apps/server/dist/` folder is copied into the image, so the `.sql` migrations are included
- [ ] No Docker secrets and no credentials in environment variables
- [ ] `KANKYO_ORIGIN`, `HOST` and `KANKYO_TRUSTED_PROXIES` are documented
- [ ] No published port: Caddy reaches the container on the `proxy` network
- [ ] The container starts, and a first run creates the owner (setup code from the container log)
- [ ] Data survives a container restart (the owner can still log in)
- [ ] The CSP test passes against the container
- [ ] The pending Caddy criterion of ticket 04 (login through Caddy from another device, the trusted-proxy check, and rate limiting per device) is completed, or explicitly left for the owner with a checklist in this ticket
- [ ] Merged into `main` locally (no push, no remote)
