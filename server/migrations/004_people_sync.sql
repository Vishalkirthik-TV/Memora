ALTER TABLE people ADD COLUMN IF NOT EXISTS phone varchar(16);
ALTER TABLE people ADD COLUMN IF NOT EXISTS birthday varchar(10);
ALTER TABLE people ADD COLUMN IF NOT EXISTS conversation_starters jsonb NOT NULL DEFAULT '[]';
CREATE UNIQUE INDEX IF NOT EXISTS people_owner_phone_idx ON people(user_id, phone);
