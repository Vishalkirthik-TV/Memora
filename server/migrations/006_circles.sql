-- Existing users keep their private space until they explicitly choose setup.
ALTER TABLE users ADD COLUMN IF NOT EXISTS setup text NOT NULL DEFAULT 'legacy'
  CHECK (setup IN ('legacy','started','complete'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS draft jsonb NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS birthday date;
ALTER TABLE users ADD COLUMN IF NOT EXISTS relation varchar(80);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone varchar(16);
ALTER TABLE users ADD COLUMN IF NOT EXISTS care_type text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS portrait_key text;

-- One patient owns one circle. people.user_id and memories.user_id already
-- reference this same immutable owner, including pre-onboarding records.
CREATE TABLE IF NOT EXISTS care_circles (
  patient_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  invite_seed text NOT NULL,
  code_hash text UNIQUE NOT NULL,
  token_hash text UNIQUE NOT NULL,
  paused boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days'
);
CREATE TABLE IF NOT EXISTS circle_members (
  patient_id uuid REFERENCES care_circles(patient_id) ON DELETE CASCADE,
  caregiver_id uuid REFERENCES users(id) ON DELETE CASCADE,
  relation varchar(80) NOT NULL,
  status text NOT NULL CHECK(status IN ('active','pending','removed')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(patient_id, caregiver_id),
  CHECK (patient_id <> caregiver_id)
);
CREATE INDEX IF NOT EXISTS caregivers_by_account ON circle_members(caregiver_id);
ALTER TABLE people ADD COLUMN IF NOT EXISTS linked_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS linked_person_account ON people(user_id, linked_user_id);
