-- 0005: A Snapshot's time is kept to the millisecond (slice 2, ticket 01), so a fresh Snapshot
-- starts its age line empty and never reads older than it is. Every other time stays in Unix
-- seconds. The column keeps its name and type: only the unit of snapshots.taken_at changes.
UPDATE snapshots SET taken_at = taken_at * 1000;
