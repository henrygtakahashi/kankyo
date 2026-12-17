# 01: Server-side age precision

**What to build:** the server half of the age line fix (the web half was merged on 2026-12-15). Polls run every 15 s from start to start, a Snapshot's time is kept to the millisecond, and a Snapshot under one second old never reads "1 s ago". See the spec, "Ticket 01".

**Blocked by:** none

**Status:** done

- [x] The poller schedules each poll 15 s after the previous one started; a read longer than the interval is not overlapped (tested on the injected clock)
- [x] A migration converts `snapshots.taken_at` to Unix milliseconds (database-level test from the previous schema version)
- [x] `snapshotTakenAt` in `BoardWidget` and `InstanceStatus` is Unix milliseconds; the Board and the Instance pages read it correctly
- [x] `formatAge` never says "1 s ago" for an age under one second
- [x] The margin comment in `refresh-schedule.ts` matches the new behaviour
- [x] Seen in the real app: the age line resets when it fills and a new one starts empty

**Notes from the implementation (2026-12-16):**
- A Snapshot is timed from the start of its read (the moment the next poll is counted from), so the next Snapshot is never early against its time plus the interval; it is late only by as long as its read takes, which the Board's 250 ms margin covers.
- Under one second the age reads "0 s ago" ("0 seconds ago" spoken), in the existing s/min/h vocabulary; `formatAge` already floored, so the "1 s ago" came from the server's rounding, now gone.
- Migration `0005-snapshot-times-in-milliseconds.sql` multiplies `snapshots.taken_at` by 1000; every other time stays in Unix seconds (noted in `docs/references/kankyo-schema.sql`).
- Real-app check (2026-12-17, the owner's screen recording on the homelab after deploying `11a6bda`): Snapshots at 20:57:29, 20:57:44 and 20:57:59, 15 s apart; the age line counts 0 to 14 s, fills, and restarts empty at "0 s ago".
