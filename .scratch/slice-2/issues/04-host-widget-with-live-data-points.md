# 04: The Host Widget's live Data points

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** reading node_exporter: the in-house parser, the 7 Data points (CPU and network as rates from in-memory counters, Disks as a list of rows, CPU package temperature, uptime), the new value kinds `temperature` and `throughput`, the `list` kind's new row shape with a compact percent scale per row, and the Host Widget's design. See the spec, "Ticket 04".

**Blocked by:** 03

**Status:** ready-for-agent

**Before starting:** the owner decides the spec's two open points (boot partitions in Disks; one disk mounted twice).

- [ ] The parser reads the recorded fixture; the fixture is sanitized by the recording script, passes Host's allowlist hygiene check, and was shown to the owner before it was committed
- [ ] CPU, Memory, Disks, Temperature, Network in, Network out and Uptime come from the fake node_exporter and update on the next poll
- [ ] Rates are absent on the first reading and present on the second; a counter going backwards yields no value that round
- [ ] Disks lists every real filesystem fullest first, with the exclusions in the spec; an unmounted disk's row is gone on the next poll; an empty list draws "no disks"
- [ ] Temperature is coretemp's "Package id 0", else the hottest coretemp core, else "—"
- [ ] Throughput is drawn in SI bits per second with 3 significant figures; temperature in whole °C; uptime in its two largest units without seconds, "just now" under a minute
- [ ] An absent Data point draws "—" and is spoken as "not measured yet"
- [ ] The Widget's design says that CPU and network are averages over the last interval and that network is all traffic through the physical NIC
- [ ] Size and arrangement decided with Impeccable and approved by the owner, committed before any variant exploration; `DESIGN.md` gains the list-row scale variant
- [ ] Layout tests at 360 and 1440 px: no unit wraps away from its number, each Disks row on one line
