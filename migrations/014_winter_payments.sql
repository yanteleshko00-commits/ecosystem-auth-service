CREATE TABLE IF NOT EXISTS winter_payment_events (
 id TEXT PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 amount_rub INTEGER NOT NULL CHECK(amount_rub=149),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS winter_payment_events_user_idx ON winter_payment_events(user_id);
