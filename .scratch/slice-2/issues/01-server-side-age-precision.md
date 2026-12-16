# 01: Server-side age precision

**What to build:** the server half of the age line fix (the web half was merged on 2026-12-15). Polls run every 15 s from start to start, a Snapshot's time is kept to the millisecond, and a Snapshot under one second old never reads "1 s ago". See the spec, "Ticket 01".

**Blocked by:** none

**Status:** ready-for-agent

- [ ] The poller schedules each poll 15 s after the previous one started; a read longer than the interval is not overlapped (tested on the injected clock)
- [ ] A migration converts `snapshots.taken_at` to Unix milliseconds (database-level test from the previous schema version)
- [ ] `snapshotTakenAt` in `BoardWidget` and `InstanceStatus` is Unix milliseconds; the Board and the Instance pages read it correctly
- [ ] `formatAge` never says "1 s ago" for an age under one second
- [ ] The margin comment in `refresh-schedule.ts` matches the new behaviour
- [ ] Seen in the real app: the age line resets when it fills and a new one starts empty
