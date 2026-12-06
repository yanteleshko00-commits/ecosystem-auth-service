CREATE TABLE IF NOT EXISTS winter_payment_events (
 id TEXT PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 amount_rub INTEGER NOT NULL CHECK(amount_rub IN (149,150)),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS winter_payment_events_user_idx ON winter_payment_events(user_id);

ALTER TABLE winter_payment_events DROP CONSTRAINT IF EXISTS winter_payment_events_amount_rub_check;
ALTER TABLE winter_payment_events ADD CONSTRAINT winter_payment_events_amount_rub_check CHECK(amount_rub IN (149,150));

CREATE TABLE IF NOT EXISTS winter_promo_grants (
 user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
