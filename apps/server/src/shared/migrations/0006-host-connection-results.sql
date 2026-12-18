-- 0006: two more connection test results, for the Host Integration (ADR-0016):
-- unexpected_response (the URL answered, but not as the App) and no_authentication (the App
-- answered without asking for its Credential). SQLite can't change a CHECK in place, so the
-- credentials table is rebuilt with the same columns and rows.
CREATE TABLE credentials_new (
  instance_id       TEXT PRIMARY KEY REFERENCES instances(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('password', 'api_key', 'token')),
  ciphertext        BLOB NOT NULL,
  nonce             BLOB NOT NULL,
  key_version       INTEGER NOT NULL DEFAULT 1,
  created_at        INTEGER NOT NULL,
  last_test_at      INTEGER NOT NULL,
  last_test_result  TEXT NOT NULL CHECK (last_test_result IN
    ('ok', 'credential_rejected', 'unreachable', 'untrusted_certificate', 'certificate_changed',
     'unexpected_response', 'no_authentication'))
) STRICT;

INSERT INTO credentials_new
  SELECT instance_id, kind, ciphertext, nonce, key_version, created_at, last_test_at, last_test_result
  FROM credentials;

DROP TABLE credentials;
ALTER TABLE credentials_new RENAME TO credentials;
