CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  display_name varchar(80) NOT NULL,
  password_hash text NOT NULL,
  cloud_consent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash char(64) PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS people (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(100) NOT NULL,
  relationship varchar(80) NOT NULL,
  context varchar(1000) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);

CREATE INDEX IF NOT EXISTS people_user_id_idx ON people(user_id);

CREATE TABLE IF NOT EXISTS memories (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_id uuid,
  title varchar(140) NOT NULL,
  detail varchar(3000) NOT NULL,
  trigger_phrase varchar(200) NOT NULL DEFAULT '',
  status varchar(16) NOT NULL DEFAULT 'approved'
    CHECK (status IN ('approved', 'pending')),
  source varchar(16) NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual', 'suggested')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT memories_owner_person_fk
    FOREIGN KEY (user_id, person_id)
    REFERENCES people(user_id, id)
    ON DELETE SET NULL (person_id)
);

CREATE INDEX IF NOT EXISTS memories_user_created_idx ON memories(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS memories_person_id_idx ON memories(person_id);
