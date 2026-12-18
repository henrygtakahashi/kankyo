# 03: The Host Integration and adding a Host Instance

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the Host App (ADR-0016): its declaration (7 Data points, no Actions, 15 s poll), the Credential label and `defaultInstanceName` as declaration fields, the two-request connection test with the new outcomes `unexpected_response` and `no_authentication`, no Actions switch for an Integration without Actions, node_exporter as a `compose.yaml` service under the profile `host`, and its deployment section in `docs/deployment.md`. Host's Widget appears with its Data points drawn by the generic Widget, but reading them is ticket 04. See the spec, "Ticket 03".

**Blocked by:** 02

**Status:** done (the deployment checks are the owner's, below)

- [x] Host appears in the "Add Instance" form; its password label is "Password", its name is required with the placeholder "server"; Pi-hole keeps "App password" and "Pi-hole" (both from the declarations)
- [x] The connection test answers `ok`, `credential_rejected`, `unreachable`, `unexpected_response` and `no_authentication` against the fake node_exporter; only `unreachable` offers "Save anyway"
- [x] The Credential is stored encrypted and never returned to the browser; requests use the username `kankyo`
- [x] No Actions switch and no Actions-off hint for an Integration that declares no Actions
- [x] Saving a Host Instance creates its Default Widget titled "Host", with the Instance's name as subtitle
- [x] `compose.yaml` has node_exporter under the profile `host`, pinned by index digest, with the flags, mounts and hardening in the spec
- [x] `docs/deployment.md`: running node_exporter, the web config (`root:65534`, `0640`, read-only, outside the repository, ignored if copied in), the password and bcrypt hash, finding the `proxy` gateway and pinning Kankyō's address, the ufw rule, and one monthly update checklist for every pinned image
- [x] `docs/initial-context.md` points at ADR-0016 instead of Glances
- [ ] Deployment checks recorded here (spec, "Deployment checks"): LAN device and another `proxy` container refused, also after a reboot; only the 6 collectors' families; only physical interfaces; web config permissions

## Notes

- The deployment checks above are manual, on the homelab (`docs/deployment.md`, "Host checks"). Record their results here once done.
- `compose.yaml` pins `quay.io/prometheus/node-exporter:v1.13.1@sha256:011e2d12c5bff759b90804bda642664775d7b4b127bf5148539bb82d3f590bb7` (the index digest, checked against quay.io's `Docker-Content-Digest` on 2026-12-17; v1.13.1 is the newest release). The image's user is `nobody` (65534).
- The listen address and the web config's path come from `.env` (`NODE_EXPORTER_LISTEN_ADDRESS`, `NODE_EXPORTER_WEB_CONFIG`), so the clone needs no local edit for them. Kankyō's fixed `ipv4_address` is a commented line in `compose.yaml`: it needs `proxy` to have a subnet.
- The connection test's first request carries no Credential. A 200 with `node_` series means `no_authentication`. Any other non-401 answer means `unexpected_response`.
- Migration 0006 rebuilds `credentials` so `last_test_result` allows the two new results.
- Host's session reads `/metrics` with basic auth. A good read is `ok` with no values, so the Widget draws dashes until ticket 04. A 401 is `auth_error`.
- The `list` value is now rows (`{label, value}`) drawn plainly. `disks` declares the unit `%`. The Disks rows' design and scales come in ticket 04.
- Host's Default Widget size (w 4, h 2) is provisional; ticket 04 decides it.
