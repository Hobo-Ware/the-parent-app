-- A child's ask to watch or subscribe. Informational only: playback is granted
-- solely by the parent-signed bundle. Rows older than 30 days are deleted lazily
-- on every list call (data minimisation, see docs/dpia.md).
CREATE TABLE IF NOT EXISTS access_requests (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL,
  device_token TEXT NOT NULL,
  target TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  title TEXT NOT NULL,
  channel_title TEXT,
  thumbnail_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at_ms INTEGER NOT NULL,
  decided_at_ms INTEGER,
  UNIQUE (family_id, target, ref_id)
);

CREATE INDEX IF NOT EXISTS access_requests_device
  ON access_requests (family_id, device_token);

CREATE INDEX IF NOT EXISTS access_requests_created
  ON access_requests (created_at_ms);
