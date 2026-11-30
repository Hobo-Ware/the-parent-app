CREATE TABLE IF NOT EXISTS device_details (
  family_id TEXT NOT NULL,
  token TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT,
  first_seen_day TEXT NOT NULL,
  last_seen_day TEXT NOT NULL,
  PRIMARY KEY (family_id, token),
  UNIQUE (family_id, id)
);
