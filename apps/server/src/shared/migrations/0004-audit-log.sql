-- 0004: The Audit log (ADR-0008). Follows docs/references/kankyo-schema.sql, except that app and
-- instance_name may be NULL so account events (such as "log out everywhere") fit too, and that
-- the server writes `at` from its clock like every other table here.
-- No foreign keys: entries are plain-text copies, so renaming or deleting an Instance never
-- changes them. Insert-only; the only deletion allowed is the daily cleanup of entries older
-- than 90 days (fixed retention, not a setting), checked against SQLite's own clock.
CREATE TABLE audit_log (
  id              INTEGER PRIMARY KEY,
  at              INTEGER NOT NULL DEFAULT (unixepoch()),
  username        TEXT NOT NULL,                  -- copy
  device          TEXT NOT NULL,                  -- copy: 'web' or the device's name
  app             TEXT,                           -- copy: 'pihole'; NULL for an account event
  instance_name   TEXT,                           -- copy: 'Pi-hole'; NULL for an account event
  action          TEXT NOT NULL,                  -- 'pause_blocking', 'log_out_everywhere'
  params_json     TEXT CHECK (params_json IS NULL OR json_valid(params_json)),
  result          TEXT NOT NULL CHECK (result IN ('ok', 'error', 'denied')),
  error_message   TEXT                            -- fixed words: no secret, no domain
) STRICT;

CREATE INDEX audit_log_at ON audit_log(at);

CREATE TRIGGER audit_log_no_update
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is insert-only');
END;

-- Only entries past the 90-day retention may be deleted (by the daily cleanup job).
CREATE TRIGGER audit_log_retention_only_delete
BEFORE DELETE ON audit_log
WHEN old.at > unixepoch() - 90 * 86400
BEGIN
  SELECT RAISE(ABORT, 'audit_log entries can only be deleted after 90 days');
END;
