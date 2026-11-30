-- Seconds of play per channel per day, uploaded by a paired child device.
-- Rows older than the retention window are deleted on each upload.
CREATE TABLE IF NOT EXISTS watch_time (
  family_id TEXT NOT NULL,
  day TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  channel_title TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  PRIMARY KEY (family_id, day, channel_id)
);
