/**
 * Versioned migrations, applied in order at boot. Never edit one that has shipped: add a new one.
 * Shapes follow docs/references/kankyo-schema.sql; later tickets add their own tables.
 */
export const migrations: readonly string[] = [
  // 0001: access (ADR-0005, ADR-0006) and general settings
  `
  CREATE TABLE users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE sessions (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,
    user_agent  TEXT,
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    CHECK (expires_at <= created_at + 90 * 86400)
  ) STRICT;

  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE settings (
    key    TEXT PRIMARY KEY,
    value  TEXT NOT NULL
  ) STRICT;
  `,
];
