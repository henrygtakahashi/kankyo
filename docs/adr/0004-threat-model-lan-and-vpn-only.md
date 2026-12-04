# Threat model: never exposed to the internet

Kankyō is reachable only from the home network and over WireGuard, and is never exposed to the internet. Its defenses target three threats: other devices on the LAN or VPN, XSS, and leaked backups. Internet-facing hardening (WAF, public TLS, account lockout tuned for credential stuffing) is out of scope. Exposing Kankyō publicly would require revisiting this decision.

## Usage model

Exactly one user (the owner) on three devices:
- **PC:** always on the same LAN as the server.
- **Mac and Android phone:** may be away from home, and then always connect through WireGuard.

Nobody else may reach Kankyō. This is enforced in layers:
- Caddy's site block for Kankyō accepts requests only from the home LAN subnet and the owner's WireGuard subnet (a `remote_ip` matcher) and refuses everything else.
- The router has no port forwarding, and the Kankyō container publishes no port (ADR-0013).
- Caddy's root CA is installed and trusted on all three devices.

There is no sign-up, invitation or second-user flow. Once the first user exists, the setup endpoint is closed for good (ADR-0005). If a device is lost, the recovery path is "log out everywhere" from another device (ADR-0006).
