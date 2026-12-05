-- The parent link sealed with the PRF key of a hobopass passkey. The server
-- cannot open it; a vault is listed only to the user who owns its family.
CREATE TABLE IF NOT EXISTS vaults (
  family_id TEXT NOT NULL,
  credential_id TEXT NOT NULL,
  vault TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL,
  PRIMARY KEY (family_id, credential_id)
);
