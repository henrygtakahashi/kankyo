-- 0002: Instances and their Credentials (ADR-0007, ADR-0008, ADR-0009).
-- Shapes follow docs/references/kankyo-schema.sql, except that the last connection test keeps
-- its outcome (last_test_result) instead of a pass or fail flag, so the Instance page can say
-- why a test failed. Never edit a shipped migration: add a new file.
CREATE TABLE instances (
  id               TEXT PRIMARY KEY,
  app              TEXT NOT NULL,
  name             TEXT NOT NULL,
  url              TEXT NOT NULL,
  actions_enabled  INTEGER NOT NULL DEFAULT 0 CHECK (actions_enabled IN (0, 1)),
  tls_pin_sha256   TEXT,
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL
) STRICT;

-- Exactly one Credential per Instance, encrypted with AES-256-GCM under the master key in /keys.
-- ciphertext holds the GCM tag after the encrypted bytes. Plaintext is never stored.
CREATE TABLE credentials (
  instance_id       TEXT PRIMARY KEY REFERENCES instances(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('password', 'api_key', 'token')),
  ciphertext        BLOB NOT NULL,
  nonce             BLOB NOT NULL,
  key_version       INTEGER NOT NULL DEFAULT 1,
  created_at        INTEGER NOT NULL,
  last_test_at      INTEGER NOT NULL,
  last_test_result  TEXT NOT NULL CHECK (last_test_result IN
    ('ok', 'credential_rejected', 'unreachable', 'untrusted_certificate', 'certificate_changed'))
) STRICT;
