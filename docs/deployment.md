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

One container, built on the homelab from this repository with the `Dockerfile` and `compose.yaml` at its root. Nothing is built in the cloud, and nothing is pulled from a registry except the Node base image and, for Host, node_exporter ("Pinned images" below).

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

### Pinned images, and keeping them current

Two images are pulled from a registry, both pinned by version **and** by the digest of their multi-architecture index:

- **Node, the base image**, in the `Dockerfile`:
  ```
  ARG NODE_IMAGE=docker.io/library/node:24.22.3-bookworm-slim@sha256:873f586f…
  ```
- **node_exporter**, Host's data source (ADR-0016), in `compose.yaml`:
  ```
  image: quay.io/prometheus/node-exporter:v1.13.1@sha256:011e2d12…
  ```

A tag alone can move, but a digest can't: the same files always run the same images. It also means security fixes are never automatic: the digests are bumped by hand.

**When to update them:**
- **A Node security release for the 24 line.** These are announced on nodejs.org's blog, under "Vulnerabilities".
- **A Debian security update for bookworm** that affects a package in the slim image. The Docker Official Images rebuild the same tag, which gives it a new digest.
- **A node_exporter release** (github.com/prometheus/node_exporter, Releases), and **a Go security release** (go.dev, "Release History", and the golang-announce list): node_exporter's exposed surface is Go's HTTP and TLS stack, and a Go fix reaches it only in a new node_exporter release.
- **Otherwise, about once a month,** so updates stay small.
- **A move to a new Node major** (such as 26) is a code change, not a routine update: it goes through a ticket, with the full tests.

**Monthly checklist (one routine for both images):**
1. Find the newest tags: `24.x.y-bookworm-slim` on the Node image's page (hub.docker.com, library `node`), and `v1.x.y` on node_exporter's releases page (the image is `quay.io/prometheus/node-exporter`).
2. Get each tag's index digest, which works for amd64 and arm64 alike. With `skopeo`:
   ```sh
   skopeo inspect --raw docker://docker.io/library/node:24.x.y-bookworm-slim | sha256sum
   skopeo inspect --raw docker://quay.io/prometheus/node-exporter:v1.x.y | sha256sum
   ```
   Or with Docker: `docker buildx imagetools inspect <image>:<tag>` and read the `Digest:` at the top.
3. Put the new tag and digest in the `NODE_IMAGE` line of the `Dockerfile` and the `image:` line of `node-exporter` in `compose.yaml`.
4. For a Node bump, on a development machine, run the full checks with the same Node version (`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`).
5. On the homelab: `docker compose --profile host up -d --build`.
6. Run the CSP check against the container and sign in. For a node_exporter bump, run the Host checks below and see the Host Widget read again.
7. Commit each bump on its own, saying which version and why (for example "Node 24.x.y: security release", "node_exporter 1.x.y: Go 1.x.y security fixes").

## Host: node_exporter

Host reads the homelab machine itself from Prometheus node_exporter (ADR-0016), run from `compose.yaml` under the Compose profile `host`, so it starts only when asked for. It listens only on the gateway address of the `proxy` network, never on the LAN, and ufw lets only Kankyō's address reach it. Basic auth is a second layer behind the firewall. The traffic is plain HTTP: it never leaves the machine (ADR-0016).

The service in `compose.yaml` runs with the host's network and PID namespaces and the host's root mounted read-only at `/host` with `rslave` propagation (so a USB disk mounted later shows up), a read-only root filesystem, every capability dropped, `no-new-privileges`, and the image's non-root user `nobody` (65534). Only the collectors Host needs are on: `cpu`, `meminfo`, `filesystem`, `hwmon`, `netdev` and `stat`, with node_exporter's own metrics off and only physical network interfaces reported.

The repository keeps example addresses (`172.20.0.x`). Replace them with your own, as below.

### 1. Find the `proxy` gateway, and give Kankyō a fixed address

```sh
docker network inspect proxy --format '{{range .IPAM.Config}}{{.Subnet}} gateway {{.Gateway}}{{end}}'
docker network inspect proxy --format '{{range .Containers}}{{.Name}} {{.IPv4Address}}{{"\n"}}{{end}}'
```

The first line gives the subnet and the gateway, for example `172.20.0.0/16 gateway 172.20.0.1`. node_exporter listens on that gateway, port 9100. The second lists the containers on `proxy` and their addresses.

The firewall rule names Kankyō's address, so it must never change. In `compose.yaml`, uncomment `ipv4_address` under Kankyō's `proxy` network and set an address:
- inside the subnet, and different from Caddy's;
- where Docker won't hand it to another container: a high address (such as `172.20.0.250` in a `/16`), or a range kept out of Docker's hands by recreating `proxy` with `--ip-range` (for example `docker network create proxy --subnet 172.20.0.0/16 --ip-range 172.20.0.0/24`, then fixed addresses outside `172.20.0.0/24`).

A fixed address needs `proxy` to have been created with `--subnet`; if the first command shows no subnet, recreate `proxy` with one (detach and reattach its containers).

### 2. Create the web config, outside the repository

1. Generate a long random password in your password manager. You type it into Kankyō once, as Host's password.
2. Make its bcrypt hash. With `htpasswd` (Debian: `apache2-utils`), which prompts for it, so it stays out of the shell history:
   ```sh
   htpasswd -nBC 12 kankyo | cut -d: -f2
   ```
   Or with Python: `python3 -c 'import bcrypt, getpass; print(bcrypt.hashpw(getpass.getpass().encode(), bcrypt.gensalt(12)).decode())'`.
3. Write the web config. The username **must** be `kankyo`, the one Kankyō sends:
   ```sh
   sudo install -d -m 0755 /srv/kankyo/node-exporter
   sudo tee /srv/kankyo/node-exporter/web-config.yml >/dev/null <<'YAML'
   basic_auth_users:
     kankyo: <the bcrypt hash, starting with $2y$ or $2b$>
   YAML
   sudo chown root:65534 /srv/kankyo/node-exporter/web-config.yml
   sudo chmod 0640 /srv/kankyo/node-exporter/web-config.yml
   ```
   Owner `root`, group `65534` (the image's user, `nobody`), mode `0640`: node_exporter can read it and nothing else in the container can change it. `compose.yaml` mounts it read-only. To keep it elsewhere, set `NODE_EXPORTER_WEB_CONFIG` in `.env`.

The web config holds only a hash, but it stays out of the repository all the same: never copy it into the clone. `.gitignore` ignores any `web-config.yml` in case one slips in.

### 3. Set the listen address and start it

In the `.env` next to `compose.yaml`, set the gateway from step 1:

```sh
NODE_EXPORTER_LISTEN_ADDRESS=172.20.0.1:9100
```

Then start Kankyō with its new address and node_exporter:

```sh
docker compose --profile host up -d --build
```

From now on, use `--profile host` with every `docker compose up`, or node_exporter is left as it was. After a reboot node_exporter can't bind until Docker has created `proxy`; it exits and is restarted until it can (`restart: unless-stopped`).

### 4. Allow Kankyō, and only Kankyō, through ufw

ufw already denies incoming traffic by default, traffic from containers to the host included. Add one rule, with Kankyō's fixed address and the gateway:

```sh
sudo ufw allow from 172.20.0.250 to 172.20.0.1 port 9100 proto tcp comment 'Kankyo to node_exporter'
```

No raw nftables rules: the firewall is managed with ufw alone. Changing Kankyō's address or the gateway means changing this rule too.

### 5. Add Host in Kankyō

In Kankyō, Instances, Add Instance: App Host, URL `http://<gateway>:9100` (for example `http://172.20.0.1:9100`), the password from step 2, and a name for the machine (for example `server`). The connection test refuses to save when node_exporter answers without asking for a password ("no password asked": the web config isn't loaded) or when something else answers at the URL. A timeout usually means the ufw rule is missing or names the wrong address.

### Host checks

Run these after setting Host up, after a server reboot, and after a node_exporter update:

- [ ] **Not on the LAN:** from another device on the LAN, a connection to port 9100 on the server fails (`nc -vz -w 3 <server LAN address> 9100`).
- [ ] **Not from other containers:** from a container on `proxy` other than Kankyō, a connection to the gateway times out: `docker run --rm --network proxy docker.io/library/busybox wget -qO- -T 3 http://172.20.0.1:9100/metrics` ends with `download timed out`, not `401 Unauthorized`.
- [ ] **Back after a reboot:** both checks above still fail after a reboot, and node_exporter is listening again once Docker has created `proxy` (`sudo ss -tlnp | grep 9100` shows the gateway address).
- [ ] **Only the six collectors:** the metrics page has no series outside the families of `cpu`, `meminfo`, `filesystem`, `hwmon`, `netdev` and `stat`, and no `go_*`, `process_*` or `promhttp_*`. From the host, with the password typed at the prompt:
  ```sh
  curl -s -u kankyo http://172.20.0.1:9100/metrics | grep -v '^#' | sed 's/[{ ].*//' | sort -u
  ```
- [ ] **Only physical interfaces:** `node_network_receive_bytes_total` lists only the physical NICs (for example `eth0` or `enp3s0`), no `lo`, `docker0`, `br-…`, `veth…`, `wg…`.
- [ ] **Web config permissions:** `stat -c '%U:%g %a' /srv/kankyo/node-exporter/web-config.yml` says `root:65534 640`, and `docker inspect kankyo-node-exporter --format '{{range .Mounts}}{{.Destination}} {{.RW}}{{"\n"}}{{end}}'` shows it mounted with `false` (read-only).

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
