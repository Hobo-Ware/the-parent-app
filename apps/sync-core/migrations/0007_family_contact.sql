-- A family's optional contact email: one row per family. The email column holds
-- only a verified address; a pending code is kept as a hash bound to the address
-- it was sent to, so an unproven address is never stored.
CREATE TABLE IF NOT EXISTS family_contact (
  family_id TEXT PRIMARY KEY,
  email TEXT,
  recovery_opt_in INTEGER NOT NULL DEFAULT 0,
  recovery_opt_in_changed_ms INTEGER,
  news_opt_in INTEGER NOT NULL DEFAULT 0,
  news_opt_in_changed_ms INTEGER,
  code_hash TEXT,
  code_expires_ms INTEGER,
  code_attempts INTEGER NOT NULL DEFAULT 0
);
