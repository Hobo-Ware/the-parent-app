-- A parent browser's Web Push subscription. The endpoint and keys only let the
-- server send that one browser an encrypted "new request" nudge.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  family_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL,
  PRIMARY KEY (family_id, endpoint)
);
