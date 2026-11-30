-- ZeroCite — Supabase Postgres DDL Blueprint
-- Migration: 0001_init_zerocite.sql
-- Project: aebysbidihkrwfsclhnc | Org: citeDiff | Region: ap-northeast-2
-- Status: BLUEPRINT (not yet applied — see PLAN.md M7)
--
-- Apply via Supabase CLI:
--   supabase db push --db-url "postgresql://postgres.[ref]:[password]@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true"

-- ── cache_entries: replaces SQLite cache_entries table ───────────────────────
-- Stores Scrapingdog API responses keyed by SHA-256(endpoint + sortedParams)
CREATE TABLE IF NOT EXISTS cache_entries (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key     TEXT          NOT NULL UNIQUE,
  endpoint      TEXT          NOT NULL,
  response      JSONB         NOT NULL,
  credits_used  INT           NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cache_entries_key ON cache_entries(cache_key);
CREATE INDEX IF NOT EXISTS idx_cache_entries_expires ON cache_entries(expires_at);

-- ── credit_audit_log: replaces SQLite credit_audit_log ──────────────────────
-- Logs every Scrapingdog API call for the Live API Inspector drawer
CREATE TABLE IF NOT EXISTS credit_audit_log (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint      TEXT          NOT NULL,
  cache_hit     BOOL          NOT NULL DEFAULT false,
  credits_used  INT           NOT NULL DEFAULT 0,
  latency_ms    INT,
  status        INT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_credit_audit_created ON credit_audit_log(created_at DESC);

-- ── audit_runs: full audit result history per user/session ──────────────────
-- Stores complete audit output for dashboard history and scheduled monitoring
CREATE TABLE IF NOT EXISTS audit_runs (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID,
  query               TEXT        NOT NULL,
  target_domain       TEXT,
  competitor_domain   TEXT,
  country             TEXT        NOT NULL DEFAULT 'in',
  result              JSONB       NOT NULL,
  signal_score        INT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_runs_user ON audit_runs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_runs_query ON audit_runs(query);

-- ── billing_orders: Razorpay Payment Link events ────────────────────────────
-- Stores Payment Link lifecycle and webhook events (idempotent via event_id)
CREATE TABLE IF NOT EXISTS billing_orders (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID,
  payment_link_id     TEXT        NOT NULL UNIQUE,  -- Razorpay Payment Link ID
  amount              INT         NOT NULL,          -- In paise (e.g. 199900 = ₹1,999)
  currency            TEXT        NOT NULL DEFAULT 'INR',
  status              TEXT        NOT NULL DEFAULT 'created'
                                  CHECK (status IN ('created', 'paid', 'cancelled', 'expired')),
  razorpay_event_id   TEXT        UNIQUE,            -- Idempotency key (webhook event ID)
  reference_id        TEXT,                          -- Internal reference (user_{id}_{ts})
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_billing_orders_user ON billing_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_billing_orders_link ON billing_orders(payment_link_id);

-- ── subscriptions: user plan entitlements ───────────────────────────────────
-- One row per user; updated by Razorpay webhook handler on payment_link.paid
CREATE TABLE IF NOT EXISTS subscriptions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL UNIQUE,
  plan        TEXT        NOT NULL DEFAULT 'free'
                          CHECK (plan IN ('free', 'pro', 'agency')),
  valid_until TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);

-- ── Row Level Security (RLS) placeholder ────────────────────────────────────
-- Enable RLS on user-scoped tables (configure policies when auth is added in V1.1)
-- ALTER TABLE audit_runs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE billing_orders ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
-- Note: cache_entries and credit_audit_log are system-level, service_role access only.
