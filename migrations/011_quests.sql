-- Durable one-time quest rewards and immutable new-account referral attribution.
CREATE TABLE IF NOT EXISTS quest_referral_codes (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS quest_referrals (
  invitee_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (invitee_id <> inviter_id)
);
CREATE INDEX IF NOT EXISTS quest_referrals_inviter_idx ON quest_referrals(inviter_id);
CREATE TABLE IF NOT EXISTS quest_rewards (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('install','telegram','referral_register','referral_purchase')),
  subject text NOT NULL,
  credits int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,kind,subject),
  CHECK ((kind='install' AND credits=1) OR (kind IN ('telegram','referral_register') AND credits=2) OR (kind='referral_purchase' AND credits=3))
);
