# Deployment

Kankyō runs as a single Docker container behind Caddy, which serves it over HTTPS with Caddy's internal CA under a private name (ADR-0013). It's reachable only on the LAN (port 443) and through WireGuard.

## Settings behind Caddy

Set these on the container, or login fails or rate limiting sees every client as Caddy:

- `HOST=0.0.0.0`, so Caddy can reach Kankyō on the `proxy` network.
- `KANKYO_ORIGIN=https://kankyo.home.arpa` (the private name). State-changing requests from any other origin are refused (`403 cross_origin`). The default, `http://localhost:<PORT>`, is for development.
- `KANKYO_TRUSTED_PROXIES`: Caddy's address on the `proxy` network (see below). Only requests from these addresses have their `X-Forwarded-For` used as the client address for login rate limiting; from anywhere else the header is ignored.

### Setting `KANKYO_TRUSTED_PROXIES` safely

Whatever sends requests from a trusted address can name any client address it likes, so trust exactly Caddy and nothing else:

- **Give the Caddy container a fixed address** on the `proxy` network, and trust that one address. In Compose: give the `proxy` network a fixed `subnet`, set `ipv4_address` on Caddy's service (for example `172.20.0.2`), and set `KANKYO_TRUSTED_PROXIES=172.20.0.2`. Without a fixed address, Docker can hand Caddy's address to another container after a restart.
- **If a fixed address isn't possible, use the narrowest range that contains only Caddy** (a `/32` is one address). Never trust the whole network's range (such as `172.20.0.0/16`) while other containers are on it: each of them could then forge `X-Forwarded-For` and escape the login limit.
- **No other container on the `proxy` network may send requests to Kankyō directly.** Its port is reachable by name from every container on that network. Keep only Caddy and Kankyō on it, or put Kankyō and Caddy on a network of their own. A container that reaches Kankyō directly from an untrusted address is limited by its own address, but it bypasses Caddy's `remote_ip` filter.

Login is rate-limited per client address: 10 failed logins in 15 minutes refuse that address until the oldest failure is 15 minutes old.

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
2. **Caddy site block** for that name with `tls internal`, reverse-proxying to the Kankyō container by name on the `proxy` network. It accepts requests only from the home LAN subnet and the WireGuard subnet (a `remote_ip` matcher) and refuses everything else.
3. **Caddy's root CA certificate installed and trusted** on all three devices: PC, Mac and Android.
4. The external Docker network `proxy` exists, and Caddy is attached to it.
5. **No port forwarding** on the router for Caddy or Kankyō.
6. **The WireGuard configs on the Mac and the phone use Pi-hole as their DNS server**, so the private name resolves through the tunnel.

## Checks

Run these after setup and after any change to Caddy, WireGuard or the router.

- [ ] **Caddy site block enabled**, with the settings above on the container. Every check below needs it.
- [ ] **Name resolves through the tunnel:** on the Mac and the phone, off the home Wi-Fi (for example on mobile data) with WireGuard on, the private name resolves to the Caddy host. On the Mac: `dig kankyo.home.arpa`. On the phone: open `https://kankyo.home.arpa`. If it doesn't resolve, check the `DNS =` line of that device's WireGuard config.
- [ ] **Caddy sees real client addresses:** Caddy's access log shows the device's LAN or WireGuard address, not a Docker gateway or the WireGuard server's address. If Docker's userland proxy or WireGuard NAT (masquerade) hides the real address, the `remote_ip` matcher and Kankyō's login rate limiting both see the wrong address.
- [ ] **Allowed sources work:** the PC on the LAN, and the Mac and the phone through WireGuard, each reach the login page with no certificate warning, and signing in works from each (ticket 04).
- [ ] **Only Caddy is trusted, and only Caddy reaches Kankyō:** `docker network inspect proxy` shows Caddy at the fixed address set in `KANKYO_TRUSTED_PROXIES`, and that value is that single address (or a range containing only Caddy). Every other container on the network is one you expect, and none of them sends requests to Kankyō: from one of them, `wget -qO- http://kankyo:3000/login` either can't connect (Kankyō is on a network only Caddy shares) or the container is removed from `proxy`.
- [ ] **Rate limiting sees each device:** a few wrong passwords from the phone, then a correct sign-in from the PC, works. If the PC is refused too, Kankyō sees Caddy's address instead of the devices': check `KANKYO_TRUSTED_PROXIES`.
- [ ] **Everything else is refused:** a request from a source outside both subnets is refused by Caddy. Test it with a temporary `remote_ip` that excludes one device.
- [ ] **No route from the internet:** with WireGuard off and off the home network, the name doesn't resolve and the home IP has no open port 443.

## Consequences to keep in mind

- Caddy must be running to reach Kankyō by name.
- Name resolution depends on Pi-hole. If Pi-hole is down, the name stops resolving.
- Plain `http://` works only on `localhost`, for development. On any other origin the browser drops the `Secure` session cookie.
- The Android app (after the MVP) trusts Caddy's CA through a network security config or pins the certificate. The choice is recorded when the Android slice is specified.
