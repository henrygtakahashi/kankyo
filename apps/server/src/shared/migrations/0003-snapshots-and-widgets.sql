-- 0003: Snapshots and the Board's Widgets (ADR-0011, ADR-0012).
-- Shapes follow docs/references/kankyo-schema.sql, except that created_at is written by the
-- server's clock like every other table here. Capability keys are plain text with no foreign
-- key (ADR-0011). Deleting an Instance removes its Snapshot and Widgets with it.

-- The most recent successful read of an Instance's Data points, overwritten on every poll.
CREATE TABLE snapshots (
  instance_id  TEXT PRIMARY KEY REFERENCES instances(id) ON DELETE CASCADE,
  data_json    TEXT NOT NULL CHECK (json_valid(data_json)),
  taken_at     INTEGER NOT NULL
) STRICT;

-- One placement per Widget on the single 12-column layout; narrow screens stack in (y, x) order.
CREATE TABLE widgets (
  id           TEXT PRIMARY KEY,
  instance_id  TEXT NOT NULL REFERENCES instances(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  x            INTEGER NOT NULL CHECK (x >= 0),
  y            INTEGER NOT NULL CHECK (y >= 0),
  w            INTEGER NOT NULL CHECK (w >= 1),
  h            INTEGER NOT NULL CHECK (h >= 1),
  created_at   INTEGER NOT NULL,
  CHECK (x + w <= 12)
) STRICT;

CREATE TABLE widget_data_points (
  widget_id     TEXT NOT NULL REFERENCES widgets(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL,
  data_point    TEXT NOT NULL,
  display       TEXT NOT NULL CHECK (display IN ('number', 'status_badge', 'list')),
  options_json  TEXT CHECK (options_json IS NULL OR json_valid(options_json)),
  PRIMARY KEY (widget_id, position)
) STRICT;

-- Hidden when the Instance has actions_enabled = 0. Dangerous Actions are never placed here.
CREATE TABLE widget_actions (
  widget_id     TEXT NOT NULL REFERENCES widgets(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL,
  action        TEXT NOT NULL,
  options_json  TEXT CHECK (options_json IS NULL OR json_valid(options_json)),
  PRIMARY KEY (widget_id, position)
) STRICT;
