-- The User entity maps a google_id column (used for Google sign-in), but no earlier
-- migration created it, so schema validation failed on a database built from V1-V9.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);
