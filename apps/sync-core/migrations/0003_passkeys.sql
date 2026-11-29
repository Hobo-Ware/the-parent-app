-- A parent's passkey. The vault is the parent link sealed with a key only that
-- passkey can derive (WebAuthn PRF); the server cannot open it.
CREATE TABLE IF NOT EXISTS passkeys (
  credential_id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL,
  transports TEXT NOT NULL,
  vault TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS passkeys_family ON passkeys (family_id);
