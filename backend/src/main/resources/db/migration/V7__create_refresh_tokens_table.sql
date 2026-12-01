-- Refresh tokens table for token rotation.
--
-- V1 already created an earlier version of this table (with expiry_date and no
-- revoked flag), so a plain CREATE TABLE here failed on every fresh database.
-- Each statement below is safe to run whether or not that earlier table exists.
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id BIGSERIAL PRIMARY KEY,
    token VARCHAR(512) NOT NULL UNIQUE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked BOOLEAN NOT NULL DEFAULT FALSE
);

-- Bring the V1 version of the table up to the shape above
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
        AND table_name = 'refresh_tokens'
        AND column_name = 'expiry_date'
    ) THEN
        ALTER TABLE refresh_tokens RENAME COLUMN expiry_date TO expires_at;
    END IF;
END $$;

ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS revoked BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE refresh_tokens SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
ALTER TABLE refresh_tokens ALTER COLUMN created_at SET NOT NULL;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_refresh_token ON refresh_tokens(token);
CREATE INDEX IF NOT EXISTS idx_refresh_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_expires_at ON refresh_tokens(expires_at);
