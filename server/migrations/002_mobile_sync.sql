ALTER TABLE people ADD COLUMN IF NOT EXISTS mobile_client_id text;
ALTER TABLE memories ADD COLUMN IF NOT EXISTS mobile_client_id text;

CREATE UNIQUE INDEX IF NOT EXISTS people_user_mobile_client_id_idx
  ON people(user_id, mobile_client_id);
CREATE UNIQUE INDEX IF NOT EXISTS memories_user_mobile_client_id_idx
  ON memories(user_id, mobile_client_id);
