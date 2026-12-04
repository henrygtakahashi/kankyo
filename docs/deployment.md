# Deployment

Kankyō runs as a single Docker container behind Caddy, which serves it over HTTPS with Caddy's internal CA under a private name (ADR-0013). It's reachable only on the LAN (port 443) and through WireGuard.

> **Not before slice 1 ticket 02.** Login has no rate limiting until ticket 02 (session hardening) is done. Until then, Kankyō must be reachable only from `localhost`: not through Caddy, and not from any other device. Keep the Caddy site block disabled until ticket 02 is complete.

## Usage model

One user on three devices (ADR-0004):
- **PC:** always on the home LAN.
- **Mac and Android phone:** may be away from home, and then always connect through WireGuard.

Nobody else may reach Kankyō. There is no sign-up or invitation. The setup endpoint closes for good once the first user exists, and "log out everywhere" is the recovery path for a lost device.

## Container

- Joins the external Docker network `proxy` and **publishes no port**. Caddy reaches it by container name.
- Volumes: `/data` (SQLite database, included in backups) and `/keys` (master key, **excluded** from backups) (ADR-0007).
- Runs as a non-root user with a read-only filesystem except `/data` and `/keys` (ADR-0010).

## Prerequisites outside this repository

1. **Local DNS record in Pi-hole** for the private name (for example `kankyo.home.arpa`), pointing at the Caddy host.
2. **Caddy site block** for that name (written ahead of time, but **enabled only after ticket 02**; see Checks) with `tls internal`, reverse-proxying to the Kankyō container by name on the `proxy` network. It accepts requests only from the home LAN subnet and the WireGuard subnet (a `remote_ip` matcher) and refuses everything else.
3. **Caddy's root CA certificate installed and trusted** on all three devices: PC, Mac and Android.
4. The external Docker network `proxy` exists, and Caddy is attached to it.
5. **No port forwarding** on the router for Caddy or Kankyō.
6. **The WireGuard configs on the Mac and the phone use Pi-hole as their DNS server**, so the private name resolves through the tunnel.

## Checks

Run these after setup and after any change to Caddy, WireGuard or the router.

- [ ] **Ticket 02 (session hardening) is complete.** Don't continue until it is.
- [ ] **Caddy site block enabled**, only after ticket 02 is complete. Every check below needs it.
- [ ] **Name resolves through the tunnel:** on the Mac and the phone, off the home Wi-Fi (for example on mobile data) with WireGuard on, the private name resolves to the Caddy host. On the Mac: `dig kankyo.home.arpa`. On the phone: open `https://kankyo.home.arpa`. If it doesn't resolve, check the `DNS =` line of that device's WireGuard config.
- [ ] **Caddy sees real client addresses:** Caddy's access log shows the device's LAN or WireGuard address, not a Docker gateway or the WireGuard server's address. If Docker's userland proxy or WireGuard NAT (masquerade) hides the real address, the `remote_ip` matcher and Kankyō's login rate limiting both see the wrong address.
- [ ] **Allowed sources work:** the PC on the LAN, and the Mac and the phone through WireGuard, each reach the login page with no certificate warning.
- [ ] **Everything else is refused:** a request from a source outside both subnets is refused by Caddy. Test it with a temporary `remote_ip` that excludes one device.
- [ ] **No route from the internet:** with WireGuard off and off the home network, the name doesn't resolve and the home IP has no open port 443.

## Consequences to keep in mind

- Caddy must be running to reach Kankyō by name.
- Name resolution depends on Pi-hole. If Pi-hole is down, the name stops resolving.
- Plain `http://` works only on `localhost`, for development. On any other origin the browser drops the `Secure` session cookie.
- The Android app (after the MVP) trusts Caddy's CA through a network security config or pins the certificate. The choice is recorded when the Android slice is specified.
