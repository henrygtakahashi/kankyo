-- A database as ticket 05's code created it (migrations inline in migrations.ts),
-- dumped from a real file at schema version 1, with one user and one setting.
-- Used by migrations.test.ts. Never edit: it stands for databases already in use.
BEGIN TRANSACTION;
CREATE TABLE sessions (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,
    user_agent  TEXT,
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    CHECK (expires_at <= created_at + 90 * 86400)
  ) STRICT;
CREATE TABLE settings (
    key    TEXT PRIMARY KEY,
    value  TEXT NOT NULL
  ) STRICT;
INSERT INTO "settings" VALUES('fixture','kept');
CREATE TABLE users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  ) STRICT;
INSERT INTO "users" VALUES('01JFIXTUREUSER0000000000000','owner','not-a-real-hash',1796400000);
CREATE INDEX sessions_user ON sessions(user_id);
COMMIT;
PRAGMA user_version = 1;
