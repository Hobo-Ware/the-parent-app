-- Schema for the managed-cloud (D1) target. Mirrors the tables the self-host
-- bun:sqlite adapter creates on open, so both targets share one SQL shape.
CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY,
  owner_token TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  family_id TEXT,
  token TEXT,
  revoked INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (family_id, token)
);

CREATE TABLE IF NOT EXISTS bundles (
  family_id TEXT PRIMARY KEY,
  signed TEXT NOT NULL
);
