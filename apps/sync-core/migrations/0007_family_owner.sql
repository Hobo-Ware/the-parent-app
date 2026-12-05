-- The hobopass user that owns a family. Null until a signed-in parent claims it.
ALTER TABLE families ADD COLUMN owner_user_id TEXT;

CREATE INDEX IF NOT EXISTS families_owner ON families (owner_user_id);
