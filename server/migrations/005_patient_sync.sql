ALTER TABLE users ADD COLUMN IF NOT EXISTS role text CHECK (role IN ('patient','caregiver'));
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS extension_sync boolean NOT NULL DEFAULT false;
