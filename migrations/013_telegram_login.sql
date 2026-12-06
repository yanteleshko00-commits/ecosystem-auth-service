ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_user_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_telegram_user_id_unique ON users(telegram_user_id) WHERE telegram_user_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS telegram_login_challenges (
 challenge_hash TEXT PRIMARY KEY,
 browser_hash TEXT NOT NULL UNIQUE,
 device_hash TEXT NOT NULL,
 referral_code UUID,
 telegram_user_id TEXT,
 display_name TEXT,
 proof_hash TEXT,
 attempts INTEGER NOT NULL DEFAULT 0,
 expires_at TIMESTAMPTZ NOT NULL,
 used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS telegram_login_expiry_idx ON telegram_login_challenges(expires_at);

ALTER TABLE telegram_login_challenges ADD COLUMN IF NOT EXISTS qr_login BOOLEAN NOT NULL DEFAULT FALSE;
