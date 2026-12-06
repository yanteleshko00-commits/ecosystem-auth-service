CREATE TABLE IF NOT EXISTS telegram_link_challenges (
 challenge_hash TEXT PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
 telegram_user_id TEXT,
 proof_hash TEXT,
 attempts INTEGER NOT NULL DEFAULT 0,
 expires_at TIMESTAMPTZ NOT NULL,
 used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS telegram_link_expiry_idx ON telegram_link_challenges(expires_at);
