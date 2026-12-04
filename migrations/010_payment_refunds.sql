ALTER TABLE billing_events ADD COLUMN IF NOT EXISTS refunded_kopecks integer NOT NULL DEFAULT 0 CHECK (refunded_kopecks >= 0 AND refunded_kopecks <= amount_rub * 100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS credit_debt integer NOT NULL DEFAULT 0 CHECK (credit_debt >= 0);
