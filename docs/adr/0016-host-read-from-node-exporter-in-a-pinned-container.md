# Host is read from Prometheus node_exporter, run in a container pinned by digest

Host, the App for a homelab machine itself, reads its Data points from Prometheus node_exporter running on that machine. node_exporter runs as a container from the official image, pinned by digest like the Node base image (`docs/deployment.md`), with the host's network and PID namespaces and the host's root filesystem mounted read-only with `rslave` propagation (`--path.rootfs=/host`). The propagation is what makes a disk mounted or unmounted after the container started, such as a USB disk, appear or disappear. Only the collectors Host's Data points need are enabled. Host has no Actions.

node_exporter listens only on the gateway address of the Docker network `proxy` (such as `172.20.0.1:9100`), never on the LAN address, so no other device on the LAN can open a connection to it. Kankyō gets a fixed address on `proxy`. The host's firewall is ufw, which already denies incoming traffic by default, including traffic from containers to the host. One ufw rule lets Kankyō's address reach port 9100 on the gateway address; every other container on `proxy`, Caddy included, is refused. Basic auth (node_exporter's web config, the Credential stored encrypted like any other, ADR-0007) is a second layer behind the firewall.

## Considered Options

Data source:

- **Glances**: rejected. Its API is unauthenticated by default and it has exposed process command lines (GHSA-wvxv-4j8q-4wjq).
- **Netdata**: rejected. Telemetry is on by default (against ADR-0001) and its dashboard is not under an open-source licence.
- **Beszel**: rejected as a poor fit. Its agent speaks only to Beszel's own hub.

How node_exporter runs:

- **Debian's native package (`prometheus-node-exporter`) under systemd**: rejected, checked on 2026-12-15 for Debian 13 (trixie). It was the preferred option, since with host networking, host PID and the host root mounted a container isolates little, and the package would be updated by the unattended-upgrades already running. But:
  - trixie ships 1.9.0 (`1.9.0-1+b4`), four minor versions behind upstream's 1.13.1, with no `trixie-security` version;
  - Debian gives Go packages only limited security support (trixie release notes, 5.2.3.2): fixes, including rebuilds against a patched Go standard library (the `+bN` binNMUs), arrive only in point releases, about every two months, never as a security advisory. node_exporter's exposed surface is Go's HTTP and TLS stack, so a fix there could take months to arrive.

  The security tracker listed no open issue for the package on that date. If Debian ever gives Go packages full security support, this choice is worth revisiting.

Where node_exporter listens:

- **The LAN address, with a firewall rule allowing only Kankyō**: rejected. The port would be open on the LAN, and one firewall mistake would expose it to every device.
- **A small Docker network shared by Kankyō and node_exporter**: not possible. A container on the host's network can't join a bridge network.
- **Raw nftables rules instead of ufw**: rejected. The host's firewall is already managed with ufw, and mixing the two is error-prone.

Transport between Kankyō and node_exporter:

- **TLS with a self-signed certificate pinned by Kankyō (ADR-0009)**: rejected. The traffic is plain HTTP with basic auth, because it never leaves the host: it crosses only the `proxy` bridge between Kankyō's container and the host. Reading it takes root on the host, which can already read `/keys` and the database. The only other path is another container on `proxy` with `NET_RAW` (which Docker grants by default) spoofing the gateway's address to intercept it. Kankyō drops every capability (ADR-0010); Caddy, by default, does not. So `docs/deployment.md` recommends running Caddy with `cap_drop: [ALL]` and `cap_add: [NET_BIND_SERVICE]`, and keeping only Caddy and Kankyō on `proxy`. A certificate would also have to be rotated before it expires, or Host would go down as "certificate changed". If node_exporter on another machine is ever read across the LAN, that Instance uses TLS with pinning.

## Consequences

- Security fixes are not automatic: the digest is bumped by hand when upstream releases, as for the Node base image. Missing a release leaves a known flaw in place, which is the risk the native package would have carried for longer.
- The container's hardening (read-only root, non-root user, every capability dropped, `no-new-privileges`) still applies, but with the host's network and PID namespaces it is a thin boundary: node_exporter must stay limited to the collectors Host needs.
- node_exporter can bind only once Docker has created the `proxy` network and its gateway address exists; after a reboot it may fail until then and is restarted by its restart policy.
- Kankyō's address on `proxy` must be fixed, and the firewall rule names it; changing either means changing the other.
- A second image is pulled from a registry, besides the Node base image (`docs/deployment.md`).
- `docs/initial-context.md` lists Glances for system metrics; this decision supersedes it.
