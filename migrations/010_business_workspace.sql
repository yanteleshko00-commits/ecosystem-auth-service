CREATE TABLE IF NOT EXISTS cloud_materials (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
 kind TEXT NOT NULL CHECK (kind IN ('text','math','chat','project','game','image_prompt','other')),
 content TEXT NOT NULL CHECK (octet_length(content) <= 65536),
 revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS cloud_materials_user_updated_idx ON cloud_materials(user_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS referral_codes (
 user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 code TEXT UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS referral_claims (
 referred_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 inviter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 awarded_at TIMESTAMPTZ,
 CHECK (referred_id <> inviter_id)
);
CREATE INDEX IF NOT EXISTS referral_inviter_idx ON referral_claims(inviter_id);
CREATE TABLE IF NOT EXISTS test_payment_orders (
 id UUID PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 package_id TEXT NOT NULL CHECK(package_id IN ('mini','pro','max')),
 amount_rub INTEGER NOT NULL CHECK(amount_rub>0),
 credits INTEGER NOT NULL CHECK(credits>0),
 provider_id TEXT UNIQUE,
 status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created','pending','waiting_for_capture','succeeded','canceled')),
 confirmation_url TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS test_payment_user_idx ON test_payment_orders(user_id,created_at DESC);
