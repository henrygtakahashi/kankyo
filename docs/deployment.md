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
- **Run Caddy without the capabilities it doesn't need:** `cap_drop: [ALL]` and `cap_add: [NET_BIND_SERVICE]` (to listen on 80 and 443). Docker grants `NET_RAW` by default, and with it a container on `proxy` could spoof another address on that network and intercept traffic, such as Kankyō's plain-HTTP reads from node_exporter (ADR-0016). Kankyō already drops every capability (ADR-0010).

Login is rate-limited per client address: 10 failed logins in 15 minutes refuse that address until the oldest failure is 15 minutes old.

## Usage model

One user on three devices (ADR-0004):
- **PC:** always on the home LAN.
- **Mac and Android phone:** may be away from home, and then always connect through WireGuard.

Nobody else may reach Kankyō. There is no sign-up or invitation. The setup endpoint closes for good once the first user exists, and "log out everywhere" is the recovery path for a lost device.

## Container

One container, built on the homelab from this repository with the `Dockerfile` and `compose.yaml` at its root. Nothing is built in the cloud and nothing is pulled from a registry except the Node base image.

- **Joins the external Docker network `proxy` and publishes no port.** Caddy reaches it as `http://kankyo:3000`.
- **Hardened (ADR-0010):**
  - runs as the image's non-root `node` user (uid 1000);
  - the root filesystem is read-only (`read_only: true`; under Podman also `--read-only-tmpfs=false`, so `/tmp` isn't writable either);
  - every capability is dropped, and `no-new-privileges` is set.
  - Only `/data` and `/keys` are writable.
- **Volumes (ADR-0007):**
  - `/data` holds the SQLite database and **is backed up**.
  - `/keys` holds the master key, which Kankyō generates on first start with mode `0600`. It **is not backed up**: a leaked backup then holds only encrypted Credentials.
  - Both are host folders, `/srv/kankyo/data` and `/srv/kankyo/keys` by default. To put them elsewhere, set `KANKYO_DATA_PATH` and `KANKYO_KEYS_PATH` in a `.env` file next to `compose.yaml`.
- **No Docker secrets, and no credentials in environment variables.** The master key lives in `/keys`, and every Credential is stored encrypted in the database.

### Configuration

Set in `compose.yaml` (see "Settings behind Caddy" above):

| Variable | Value behind Caddy | What it does |
| --- | --- | --- |
| `HOST` | `0.0.0.0` (the image's default) | Listen on the `proxy` network, not only inside the container. Development uses `127.0.0.1`. |
| `KANKYO_ORIGIN` | `https://kankyo.home.arpa` | The origin browsers use. State-changing requests from any other origin are refused. |
| `KANKYO_TRUSTED_PROXIES` | Caddy's fixed address, such as `172.20.0.2` | The only address whose `X-Forwarded-For` is believed. |

The image also sets `PORT=3000`, `KANKYO_DATA_DIR=/data`, `KANKYO_KEYS_DIR=/keys` and `KANKYO_WEB_ROOT`. Leave them alone.

### First start

1. Create the two folders, owned by uid 1000. `/keys` must be `0700`: a bind mount keeps the host folder's mode, not the image's.
   ```sh
   sudo install -d -m 0750 -o 1000 -g 1000 /srv/kankyo/data
   sudo install -d -m 0700 -o 1000 -g 1000 /srv/kankyo/keys
   ```
2. Check the three settings in `compose.yaml`, then build and start:
   ```sh
   docker compose up -d --build
   ```
3. Read the setup code from the log, open `https://kankyo.home.arpa` and create the owner:
   ```sh
   docker logs kankyo 2>&1 | grep "setup code"
   ```
   The code changes on every start until the owner exists, and then it is gone for good.
4. Back up `/srv/kankyo/data` with the rest of the homelab. Leave `/srv/kankyo/keys` out of the backup, and keep a copy of the key somewhere offline: without it, the saved Credentials can't be decrypted.

To update Kankyō itself: `git pull`, then `docker compose up -d --build`. Migrations run on start.

### Updating a server whose clone came from a different history

If the server's clone was made from a history that has since been rewritten (for example, a private history before this repository was published), `git pull` can't bring it up to date: the two histories share no commits. Don't merge them. Re-clone instead:

1. On a development machine, bundle the current repository and copy it to the server:
   ```sh
   git bundle create kankyo.bundle --all
   scp kankyo.bundle <user>@<server>:~
   ```
   (Cloning from the published repository works just as well.)
2. On the server, set the old clone aside and clone afresh in its place:
   ```sh
   mv kankyo kankyo-old
   git clone ~/kankyo.bundle kankyo
   ```
3. Carry over what lives only on the server: the `.env` next to `compose.yaml`, if there is one, and any setting changed in `compose.yaml` (`KANKYO_ORIGIN`, `KANKYO_TRUSTED_PROXIES`). Compare with `diff kankyo-old/compose.yaml kankyo/compose.yaml`.
4. Build and start: `cd kankyo && docker compose up -d --build`. The Compose project is named `kankyo` whatever the folder is called, so the same container is replaced.
5. Once Kankyō opens and signs in, delete `kankyo-old`.

The database and the master key are unaffected: they live in the data and keys folders (`/srv/kankyo/data` and `/srv/kankyo/keys` by default), outside the clone. If `KANKYO_DATA_PATH` or `KANKYO_KEYS_PATH` points inside the old clone, move those folders out and update `.env` before deleting it.

Later updates work as usual: `git pull` from the same source (a bundle copied to the same path, or the published repository), then `docker compose up -d --build`.

### CSP check against the container

An opt-in test loads the container's pages in Firefox under the policy the container really sends:
- the login page;
- with the owner's password given, also the Board, Instances, Add Instance and Activity.

From the repository, on a machine with Firefox and a way to reach the container, run:

```sh
NODE_USE_SYSTEM_CA=1 KANKYO_CONTAINER_CA=/path/to/caddy-root.crt \
  KANKYO_CONTAINER_URL=https://kankyo.home.arpa KANKYO_CONTAINER_PASSWORD='…' \
  npx vitest run apps/web/test/container-csp.test.ts
```

The test's Firefox starts with a fresh profile, so `KANKYO_CONTAINER_CA` names Caddy's root certificate for it to trust (it needs NSS's `certutil`, from `nss-tools` on Fedora). `NODE_USE_SYSTEM_CA=1` lets Node use the system's trusted roots, which already include Caddy's on a machine set up as in "Prerequisites". Against a local container over plain `http://localhost`, leave both out. If the installed root's file is readable only by root (as under `/etc/pki/ca-trust/source/anchors/` on Fedora), copy it once to a readable place with `sudo install -m 0644 <file> ~/caddy-root.crt`; it's a public certificate, not a secret.

If the owner isn't named `owner`, add `KANKYO_CONTAINER_USERNAME=<name>`. The URL must be the container's `KANKYO_ORIGIN`. The password is typed for this one command and never saved. Without `KANKYO_CONTAINER_URL` the test is skipped.

### The base image, and keeping it current

The `Dockerfile` pins Node by version **and** by the digest of its multi-architecture index:

```
ARG NODE_IMAGE=docker.io/library/node:24.22.3-bookworm-slim@sha256:873f586f…
```

A tag alone can move, but a digest can't: the same `Dockerfile` always builds on the same base.

**When to update it:**
- **A Node security release for the 24 line.** These are announced on nodejs.org's blog, under "Vulnerabilities".
- **A Debian security update for bookworm** that affects a package in the slim image. The Docker Official Images rebuild the same tag, which gives it a new digest.
- **Otherwise, about once a month,** so updates stay small.
- **A move to a new Node major** (such as 26) is a code change, not a routine update: it goes through a ticket, with the full tests.

**How:**
1. Find the newest `24.x.y-bookworm-slim` tag on the image's page (hub.docker.com, library `node`).
2. Get its index digest, which works for amd64 and arm64 alike. With `skopeo`:
   ```sh
   skopeo inspect --raw docker://docker.io/library/node:24.x.y-bookworm-slim | sha256sum
   ```
   Or with Docker: `docker buildx imagetools inspect node:24.x.y-bookworm-slim` and read the `Digest:` at the top.
3. Put the new tag and digest in the `NODE_IMAGE` line of the `Dockerfile`.
4. On a development machine, run the full checks with the same Node version (`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`).
5. Build the image, and on the homelab run `docker compose up -d --build`.
6. Run the CSP check against the container, and sign in.
7. Commit the `Dockerfile` change on its own, saying which version and why (for example "Node 24.x.y: security release").

## Prerequisites outside this repository

1. **Local DNS record in Pi-hole** for the private name (for example `kankyo.home.arpa`), pointing at the Caddy host.
2. **Caddy site block** for that name with `tls internal`, reverse-proxying to the Kankyō container by name on the `proxy` network. It accepts requests only from the home LAN subnet and the WireGuard subnet (a `remote_ip` matcher) and refuses everything else.
3. **Caddy's root CA certificate installed and trusted** on every device that uses Kankyō. Firefox keeps its own certificate store: import the root there too, under Settings → Privacy & Security → Certificates → View Certificates → Authorities, trusted to identify websites. Never accept a per-site exception instead: Caddy's leaf certificates rotate, so the exception breaks and the warning comes back.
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
- [ ] **Everything else is refused:** a request from a source outside the allowlist is refused by Caddy. Test it by name from a machine that isn't allowed, such as the server itself: `curl -v --resolve kankyo.home.arpa:443:<Caddy host> https://kankyo.home.arpa/` must end without an HTTP status (for example curl error 92, connection aborted) while an allowed device still opens Kankyō. Testing by IP address (`https://192.168.1.2/`) proves nothing: TLS fails before the allowlist is reached. Or use a temporary `remote_ip` that excludes one device.
- [ ] **No route from the internet:** with WireGuard off and off the home network, the name doesn't resolve and the home IP has no open port 443.

### Example: starting with one device

A narrower allowlist is fine while only one device uses Kankyō. Caddy's `remote_ip` can then be that device's address alone (for example `192.168.1.20`), and the proxy network can hold only `caddy` (`172.20.0.2`, the value of `KANKYO_TRUSTED_PROXIES`) and `kankyo`. From that device, run the checks above that don't need the others: signing in through Caddy and the container CSP test, Caddy logging the device's own address, no published port, a request by name from a machine outside the allowlist refused, and no open port 443 from the internet.

To add a device that connects through WireGuard later:
1. Add the WireGuard subnet (for example `10.8.0.0/24`) to Caddy's `remote_ip` allowlist.
2. Trust Caddy's root CA on the device (in Firefox's own store too, if it uses Firefox).
3. Set Pi-hole as the DNS server in its WireGuard tunnel.
4. Run the checks above that name that device: the name resolving through the tunnel, signing in, its WireGuard address in Caddy's log, and rate limiting per device.

## Consequences to keep in mind

- Caddy must be running to reach Kankyō by name.
- Name resolution depends on Pi-hole. If Pi-hole is down, the name stops resolving.
- Plain `http://` works only on `localhost`, for development. On any other origin the browser drops the `Secure` session cookie.
- The Android app (after the MVP) trusts Caddy's CA through a network security config or pins the certificate. The choice is recorded when the Android slice is specified.
