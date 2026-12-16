# Spec: Slice 2, Host and Health

Status: ready-for-agent

Decided in a grilling session with the owner on 2026-12-15. Vocabulary is in `GLOSSARY.md` (Host and Attention were added that day); the source and deployment of Host's data are in ADR-0016.

## Problem Statement

Kankyō shows one App, Pi-hole. To see how the server itself is doing (is the CPU busy, is memory or a disk filling up, is it running hot, how much traffic goes through it, did it restart) I have to log in to the server or open another tool. I also have no single answer to "is everything OK?": with one Instance the Widget is the answer, but with two it should be said once, in the page header and in the browser tab, and announced when it changes.

The Pi-hole Widget's age line also still has a small timing error from the server: polls run every 15 s after the previous read ends, not every 15 s, and a Snapshot's time is rounded down to the second.

## Solution

A second App, **Host**: the homelab machine itself, read from Prometheus node_exporter running on it (ADR-0016). I add it from the same "Add Instance" form as Pi-hole, give it a name (such as "server") and its password, and a Default Widget titled "Host" shows CPU, memory, every disk, CPU temperature, network in and out, and uptime, refreshed every 15 s. Host is read-only: it has no Actions.

To get there, the Board stops drawing every Widget as a Pi-hole Widget: one Widget is drawn from its Data points' Displays, as ADR-0011 always described, with Pi-hole's Pause and Resume row as the only part that belongs to one App.

**Health** then answers "is everything OK?" in the Board's header line, in the tab title, and in a polite live region.

## User Stories

### Age precision

1. As the owner, I want each Instance polled every 15 s from the start of one read to the start of the next, so that the age line fills and resets on a steady beat.
2. As the owner, I want a Snapshot's time kept to the millisecond, so that a fresh Snapshot starts its age line empty and never reads older than it is.
3. As the owner, I want a Snapshot less than a second old not to say "1 s ago".

### Widgets drawn from their Displays

4. As the owner, I want every Widget drawn the same way from its Data points' Displays, so that a new App needs only its declaration.
5. As the owner, I want the Pi-hole Widget to look and behave exactly as today in every state, apart from the unit spacing below.
6. As the owner, I want a visible non-breaking space between every number and its unit ("8,5 %", "52 °C", "12,4 Mbit/s"), drawn and spoken, so that units read naturally in my locale and never wrap away from their number.
7. As the owner, I want every percent reading to carry its 0 to 100 scale, so that its proportion reads at a glance.

### Adding a Host Instance

8. As the owner, I want to pick Host in the "Add Instance" form, enter node_exporter's URL and its password, test the connection and save.
9. As the owner, I want the form's password label and default name to come from the App's declaration ("Password" and no default name for Host; "App password" and "Pi-hole" for Pi-hole), so that I must name my machine and its Widget never reads "Host, Host".
10. As the owner, I want the connection test to refuse to save when node_exporter serves metrics without asking for a password, so that the second layer of protection can't be silently missing.
11. As the owner, I want the connection test to refuse to save when the URL answers but isn't node_exporter.
12. As the owner, I want "Save anyway" only when node_exporter can't be reached, as for Pi-hole.
13. As the owner, I want no Actions switch and no Actions-off hint for an App that has no Actions.
14. As the owner, I want `docs/deployment.md` to tell me exactly how to run node_exporter (its image, flags, web config, listen address, firewall rule, Kankyō's fixed address) and how to keep it updated, in one monthly routine with the Node base image.

### The Host Widget

15. As the owner, I want a Default Widget titled "Host", with my Instance's name as its subtitle, showing CPU, Memory, Disks, Temperature, Network in, Network out and Uptime.
16. As the owner, I want every real disk listed with its mount point and how full it is, fullest first, so that a disk filling up is obvious and an unmounted USB disk shows as a missing row.
17. As the owner, I want the temperature to be the CPU package's, never silently switching to another sensor.
18. As the owner, I want CPU and network shown as averages over the last poll interval, and "—" until two readings exist, never a negative value or a spike after a reboot.
19. As the owner, I want uptime in its two largest units ("3 d 4 h"), so that a restart shows as a sudden drop.

### Health

20. As the owner, I want the Board's header line to count Instances by Status, each non-ok count with its glyph and word, linking to the first Widget in that state.
21. As the owner, I want the tab title to say what is wrong ("1 down · Kankyō") and to be "Board · Kankyō" when nothing is.
22. As the owner using a screen reader, I want a change of Status (not of readings) announced politely.

## Implementation Decisions

### Ticket 01: server-side age precision

- **Cadence:** the poller schedules each poll 15 s after the previous one *started*, not after its read ended. A read that takes longer than the interval is not overlapped: the next poll starts when it ends.
- **`takenAt` in milliseconds:** a migration converts `snapshots.taken_at` to Unix milliseconds; `snapshotTakenAt` in `BoardWidget` and `InstanceStatus` (`packages/core`) becomes Unix milliseconds, and both web readers (the Board and the Instance pages) follow.
- **"1 s ago":** `formatAge` (`apps/web/src/features/board/format.ts`) never says "1 s ago" for an age under one second; the exact wording under one second is the ticket's to choose within the existing vocabulary.
- The margin comment in `apps/web/src/features/board/refresh-schedule.ts` is reworded to match (the next Snapshot can no longer be early because of rounding).

### Ticket 02: Widgets drawn from their Displays

- One Widget component draws any Widget: the frame, the heading (stored title) and subtitle (the Instance's live name), the Status mark, the readings in the order the Widget stores its Data points, each by its Display (`number`, `status_badge`, `list`), and the age line. The accessible name stays "‹title›, ‹Instance name›".
- **The only per-App part is Pi-hole's Actions row** (Pause 5/15/30 min, Resume), since an Action has no Display. It keeps every current behaviour: focus handling, busy, failure, checking… after a failed Action, and the Actions-off hint.
- **The percent scale belongs to the `percent` kind**, not to Pi-hole: every percent reading carries it.
- **Units:** a non-breaking space (or narrow non-breaking space) before every unit, `%` included, drawn and in the accessible text. The unit stays small and muted. This is the ticket's one visible change; `DESIGN.md` records the rule and the README screenshots (`docs/screenshots/`) are regenerated.
- This realigns the code with ADR-0011, which already said Widgets render from the Capability declaration.

### Ticket 03: the Host Integration and adding a Host Instance

**Declaration (`packages/core`):** App key `host`, name "Host", poll every 15 s, no Actions, the 7 Data points below, a Default Widget titled "Host" holding all 7. Two new optional fields on every Integration declaration:
- the Credential field's label (Pi-hole "App password", Host "Password");
- `defaultInstanceName` (Pi-hole "Pi-hole"; Host none, so the name is required, with the placeholder "server").

| Key | Label | Kind | Display | From node_exporter |
|---|---|---|---|---|
| `cpu_busy` | CPU | percent | number | `node_cpu_seconds_total`, all CPUs, share not idle between two readings |
| `memory_used` | Memory | percent | number | `1 − node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes` |
| `disks` | Disks | list | list | `node_filesystem_size_bytes`, `node_filesystem_avail_bytes`, `node_filesystem_readonly` |
| `temperature` | Temperature | temperature (new) | number | `node_hwmon_temp_celsius` joined with `node_hwmon_sensor_label` |
| `network_in` | Network in | throughput (new) | number | `node_network_receive_bytes_total`, per second |
| `network_out` | Network out | throughput (new) | number | `node_network_transmit_bytes_total`, per second |
| `uptime` | Uptime | duration | number | `node_boot_time_seconds` |

**New value kinds:** `temperature` (whole °C) and `throughput` (stored in bytes per second, drawn in SI bits per second: kbit/s, Mbit/s, Gbit/s, with 3 significant figures). Both have the `number` Display only. Numbers follow the same locale rule as every other reading (`Intl.NumberFormat` with the browser's locale). The `list` kind changes shape from a list of strings to a list of rows, each with a `label` and a `value` (for `disks`, the mount point and the used percent).

**Credential:** basic auth with the fixed username `kankyo`; the Credential is the password, encrypted like any other (ADR-0007). The bcrypt hash lives only in node_exporter's web config on the host.

**Connection test:** two requests to `/metrics`, the first without credentials, the second with them.

| Outcome | When | Saving |
|---|---|---|
| `ok` | 200 with credentials, containing `node_` series | allowed |
| `credential_rejected` | 401 with credentials | blocked |
| `unreachable` | refused or timed out (with ufw dropping packets, a missing rule is a timeout) | "Save anyway" |
| `unexpected_response` (new, App-neutral) | answered, but not like this App (no `node_` series, an HTML page): "answered, but not as Host" | blocked, no "Save anyway" |
| `no_authentication` (new) | 200 *without* credentials: the web config isn't loaded | blocked, no "Save anyway", with a pointer to `docs/deployment.md` |

Missing collectors or sensors never fail the test; they show as "—" on the Widget. Pi-hole's test is not changed.

**Instance pages:** the Actions switch and the Actions-off hint appear only for an Integration that declares Actions; driven by the declaration, not by a Host special case.

**Deployment (`compose.yaml`, `docs/deployment.md`):**
- node_exporter is a service in `compose.yaml` under the Compose profile `host` (opt-in: `docker compose --profile host up -d`), image `quay.io/prometheus/node-exporter` pinned by the digest of its multi-architecture index.
- `network_mode: host`, `pid: host`, `/:/host:ro,rslave`, `--path.rootfs=/host`; read-only root, `cap_drop: [ALL]`, `no-new-privileges`, the image's non-root user; `restart: unless-stopped` (it can't bind until Docker has created the `proxy` network after a reboot).
- Flags: `--collector.disable-defaults`, then `--collector.cpu`, `--collector.meminfo`, `--collector.filesystem`, `--collector.hwmon`, `--collector.netdev`, `--collector.stat`; `--web.disable-exporter-metrics`; `--collector.netdev.device-exclude='^(lo|docker[0-9]+|br-.+|veth.+|wg.+|tun.+|virbr.+)$'`; `--web.listen-address=<proxy gateway>:9100`; `--web.config.file=` the mounted web config.
- **Web config:** outside the repository (for example `/srv/kankyo/node-exporter/web-config.yml`), owner `root`, group `65534` (the image's user), mode `0640`, mounted read-only; the repository ignores any local copy. The doc says: generate a long random password in a password manager, create its bcrypt hash, the username must be `kankyo`.
- **Addresses:** the repository keeps example addresses (`172.20.0.x`); the doc shows how to find the real `proxy` gateway and subnet with `docker network inspect proxy`, and how to give Kankyō a fixed address on `proxy` (`ipv4_address`), distinct from Caddy's, chosen where Docker won't hand it to another container (a high address, or set `--ip-range` when recreating `proxy`).
- **Firewall:** ufw, which already denies incoming traffic by default (container-to-host traffic included). One rule: `ufw allow from <Kankyō's address> to <proxy gateway> port 9100 proto tcp comment 'Kankyo to node_exporter'`. No raw nftables.
- **Transport:** plain HTTP with basic auth (ADR-0016). The Caddy recommendation (`cap_drop: [ALL]`, `cap_add: [NET_BIND_SERVICE]`, only Caddy and Kankyō on `proxy`) is already in `docs/deployment.md`.
- **One monthly update checklist** covers every pinned image run for Kankyō (the Node base image and node_exporter): check upstream releases and Go security releases, bump the index digest, run the checks, commit the bump on its own.
- `docs/initial-context.md`'s "system metrics (Glances, instead of Cockpit)" is updated to point at ADR-0016.

### Ticket 04: the Host Widget's live Data points

- **Parser:** an in-house parser for the subset of Prometheus's text exposition format Host needs (`name{labels} value` lines, `#` lines skipped, label escaping), in Host's Integration folder. No new dependency.
- **CPU:** busy share = 1 − (Δidle + Δiowait) / Δtotal over all CPUs and modes, between two readings (iowait counts as idle).
- **Memory:** `1 − MemAvailable / MemTotal`.
- **Disks:** one row per real filesystem: mount point (with the `/host` prefix removed) and used percent `1 − avail / size`, sorted fullest first. Excluded: read-only filesystems (`node_filesystem_readonly == 1`) and these types: `tmpfs`, `devtmpfs`, `overlay`, `squashfs`, `proc`, `sysfs`, `cgroup`, `cgroup2`, `autofs`, `devpts`, `mqueue`, `nsfs`, `tracefs`, `debugfs`, `securityfs`, `pstore`, `bpf`, `configfs`, `fusectl`, `hugetlbfs`, `ramfs`, `binfmt_misc`, `rpc_pipefs`, `efivarfs`, `fuse.lxcfs`, `nfsd`; and the mount point `/boot/efi` (the EFI system partition: small and static). A separate `/boot`, when one exists, stays as a row, because a full `/boot` breaks kernel updates. A device mounted at several mount points (bind mounts) is one row, under its shortest mount point. The expected rows are `/` and the data disk's mount point (for example `/srv/data`). A disk that is unmounted simply has no row (nothing is remembered). An empty list draws "no disks".
- **Temperature:** the coretemp sensor labelled "Package id 0"; if there is none, the hottest coretemp core; if there is no coretemp, absent ("—"). Never another chip (the NVMe is a candidate for later).
- **Network in and out:** the byte counters of every interface node_exporter reports (only physical ones, after the exclusion), summed, per second. It is all traffic through the server's physical NIC, LAN traffic included (Navidrome streaming, Syncthing), not internet usage only: the Widget's design says so.
- **Uptime:** now − `node_boot_time_seconds`, drawn in its two largest units without seconds ("3 d 4 h", "5 h 12 min", "8 min"), "just now" under a minute; it changes only with each poll.
- **Rates:** the previous raw counters (CPU, network) and the time they were read are kept in memory per Instance; each rate is the difference divided by the time between the two reads. The first reading (after Kankyō starts, after the Instance is added or its Credential replaced, after it comes back from down) yields no rate: the Snapshot omits `cpu_busy`, `network_in` and `network_out`, and the other Data points are there from the first read. A counter that goes backwards (a reboot, a NIC reset) counts as a first reading again: no value that round, never a negative rate or a spike. CPU and network are averages over the last poll interval (about 15 s), not instant values, so a short spike shows diluted; the Widget's design says so.
- **An absent Data point** draws "—", spoken as "not measured yet".
- **Disks rows** carry a compact 0 to 100 scale each; `DESIGN.md` gains the list-row variant.
- **Design:** the Widget's size (`w`, `h`) and arrangement are decided in the ticket with Impeccable and approved by the owner, committing before any variant exploration.

### Ticket 05: Health

- **Header line:** the count of Instances and each non-ok count with its Status glyph and word, each linking to the first Widget in that state. `down` and `auth_error` count; `unknown` (checking…) appears only here.
- **Tab title:** `‹count› ‹state› · Kankyō` for `down` and `auth_error` (several states joined), and `Board · Kankyō` when nothing is wrong. `unknown` never appears in it.
- **Live region:** polite; announces a change of Status of `down` or `auth_error`, never a reading and never `unknown`.
- Every Instance counts alike, whatever its App. Attention is not counted (a candidate for later).

### Ticket 06: UI critique and polish

An Impeccable critique of the slice, its material fixes, the manual checks no test covers, and the README screenshots refreshed with the Host Widget.

### Ticket 07: installable by others, then public again

The repository is private until someone else can clone Kankyō and run it on their own homelab. Ticket 07 makes that possible (where an image is published, if anywhere; an example `compose.yaml` with Caddy; a step-by-step guide or setup script; a path for people who already run another reverse proxy), without weakening the security model, scans the history for personal data, and ends with the owner making the repository public.

### Several Instances of the same App

They keep working as today, with no new work, no new tests and no special cases.

## Testing Decisions

Tests follow the slice 1 seams; component tests query by role and accessible name, never by CSS class.

- **Seam 1, the server HTTP API in process, against a fake node_exporter:** connection test outcomes (ok, 401, no authentication, unexpected response, timeout); the 7 Data points from a reading; rates absent on the first reading and present on the second; a counter going backwards; a disk disappearing between polls; no coretemp; poll cadence on the injected clock; `takenAt` in milliseconds.
- **Parser and contract fixture:** one recorded `/metrics` response from the owner's server, taken with the final flags. The recording script replaces the owner's real values (mount points, interface, device paths, any hostname) with generic ones before writing the file, keeping the format and structure real. Host's own `fixture-hygiene` check (in Host's `testing/` folder, like Pi-hole's) holds an allowlist of the generic values and fails on any mount point, interface, device or label value not on it, and on any hostname-bearing series. The fixture is shown to the owner before it is committed.
- **Seam 2, component tests (web):** the generic Widget in every Pi-hole state (ok, paused with the live countdown, down with stale data, checking…, invalid password, certificate changed, placeholders, the Actions-off hint) behaving and named as before; the Host Widget with every Data point present, absent ("—"), and an empty or changing Disks list; unit text spoken with its space; Health's line, title and live region.
- **Layout tests (headless Firefox):** the Host Widget at 360 and 1440 px, no unit wrapping away from its number, Disks rows on one line each.
- **Database-level test:** the `taken_at` migration on a database at the previous schema version.

### Deployment checks (manual, recorded in ticket 03)

- From a LAN device, a connection to port 9100 on the server fails.
- From another container on `proxy` (not Kankyō), a connection to the gateway's port 9100 fails.
- Both checks are repeated after a server reboot, and node_exporter is listening again once Docker has created `proxy`.
- The metrics page contains no series outside the families of the 6 collectors (and no `go_*`, `process_*` or `promhttp_*`).
- The metrics page lists only physical interfaces (for example `eth0`).
- The web config file is `root:65534`, mode `0640`, mounted read-only.

### Manual acceptance check (slice 2 done criterion)

On the homelab: the Board shows the Pi-hole and Host Widgets side by side, both refreshed every 15 s, with the age line resetting when it fills. Unmounting the USB disk removes its row on the next poll. Stopping node_exporter turns Host down, the header line and the tab title say "1 down", and a screen reader hears the change once.

## Out of Scope

- User-built Widgets, Links, confirm and dangerous Actions, history and sparklines, notifications, the Android app, and the parked polish list (`.scratch/slice-2/notes.md`).
- Several Instances of the same App beyond what works today.
- Syncthing: slice 3.
- Changing Pi-hole's connection test.
- TLS between Kankyō and node_exporter (ADR-0016).
- Any setting for temperature units, interfaces, mount points or sensors.

## Candidates for Later

- The NVMe temperature as its own Data point.
- Remembering expected disks, so an unmounted one shows as "not mounted".
- Attention levels: thresholds an Integration declares (for example a disk above 90 %), which Health could count.
- A periodic probe without credentials: polls use the Credential, so they can't notice node_exporter later serving without authentication (for example a container recreated without its web config); only a new connection test catches it.
- TLS with pinning for node_exporter on another machine, read across the LAN.

## Further Notes

- **Ticket order:** binding order in `ticket-order.md`. 01 server-side age precision, 02 Widgets drawn from their Displays, 03 the Host Integration and adding a Host Instance, 04 the Host Widget's live Data points, 05 Health, 06 UI critique and polish, 07 make Kankyō installable by others and the repository public again.
- The web half of the age fix (Board refresh timing and the smooth age line) was merged before this slice, on 2026-12-15.
- Health was deferred from slice 1 (`.scratch/slice-1-pihole/spec.md`, Out of Scope) and shaped by ticket 12's critique (`apps/web/.impeccable/critique/2026-12-06T06-13-57Z__src.md`).
