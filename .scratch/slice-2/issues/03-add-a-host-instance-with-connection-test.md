# 03: The Host Integration and adding a Host Instance

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the Host App (ADR-0016): its declaration (7 Data points, no Actions, 15 s poll), the Credential label and `defaultInstanceName` as declaration fields, the two-request connection test with the new outcomes `unexpected_response` and `no_authentication`, no Actions switch for an Integration without Actions, node_exporter as a `compose.yaml` service under the profile `host`, and its deployment section in `docs/deployment.md`. Host's Widget appears with its Data points drawn by the generic Widget, but reading them is ticket 04. See the spec, "Ticket 03".

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Host appears in the "Add Instance" form; its password label is "Password", its name is required with the placeholder "server"; Pi-hole keeps "App password" and "Pi-hole" (both from the declarations)
- [ ] The connection test answers `ok`, `credential_rejected`, `unreachable`, `unexpected_response` and `no_authentication` against the fake node_exporter; only `unreachable` offers "Save anyway"
- [ ] The Credential is stored encrypted and never returned to the browser; requests use the username `kankyo`
- [ ] No Actions switch and no Actions-off hint for an Integration that declares no Actions
- [ ] Saving a Host Instance creates its Default Widget titled "Host", with the Instance's name as subtitle
- [ ] `compose.yaml` has node_exporter under the profile `host`, pinned by index digest, with the flags, mounts and hardening in the spec
- [ ] `docs/deployment.md`: running node_exporter, the web config (`root:65534`, `0640`, read-only, outside the repository, ignored if copied in), the password and bcrypt hash, finding the `proxy` gateway and pinning Kankyō's address, the ufw rule, and one monthly update checklist for every pinned image
- [ ] `docs/initial-context.md` points at ADR-0016 instead of Glances
- [ ] Deployment checks recorded here (spec, "Deployment checks"): LAN device and another `proxy` container refused, also after a reboot; only the 6 collectors' families; only physical interfaces; web config permissions
