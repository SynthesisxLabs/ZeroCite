-- ZeroCite Migration 0005: Persistent Postgres Rate Limits, Free 5-Audit Cached Quota & Tenant-Scoped Telemetry
-- Applied via Supabase MCP as rate_limits_cached_quota_and_scoped_telemetry

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key   TEXT         PRIMARY KEY,
  window_start TIMESTAMPTZ  NOT NULL DEFAULT now(),
  hit_count    INT          NOT NULL DEFAULT 1,
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key TEXT,
  p_limit      INT,
  p_window_ms  BIGINT
)
RETURNS TABLE (
  allowed             BOOLEAN,
  remaining           INT,
  retry_after_seconds INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now         TIMESTAMPTZ := clock_timestamp();
  v_window_len  INTERVAL := (p_window_ms::TEXT || ' milliseconds')::INTERVAL;
  v_row         public.api_rate_limits%ROWTYPE;
BEGIN
  INSERT INTO public.api_rate_limits (bucket_key, window_start, hit_count, updated_at)
  VALUES (p_bucket_key, v_now, 1, v_now)
  ON CONFLICT (bucket_key) DO NOTHING;

  SELECT * INTO v_row
  FROM public.api_rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF (v_row.window_start + v_window_len) <= v_now THEN
    UPDATE public.api_rate_limits
    SET window_start = v_now, hit_count = 1, updated_at = v_now
    WHERE bucket_key = p_bucket_key;
    RETURN QUERY SELECT true, GREATEST(0, p_limit - 1), 0;
    RETURN;
  END IF;

  IF v_row.hit_count >= p_limit THEN
    RETURN QUERY SELECT
      false,
      0,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_row.window_start + v_window_len - v_now)))::INT);
    RETURN;
  END IF;

  UPDATE public.api_rate_limits
  SET hit_count = v_row.hit_count + 1, updated_at = v_now
  WHERE bucket_key = p_bucket_key
  RETURNING * INTO v_row;

  RETURN QUERY SELECT true, GREATEST(0, p_limit - v_row.hit_count), 0;
END;
$$;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS cached_audits_used INT NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.consume_cached_audit_quota(
  p_subscriber_key TEXT,
  p_free_limit     INT DEFAULT 5
)
RETURNS TABLE (
  allowed           BOOLEAN,
  plan              TEXT,
  cached_used       INT,
  remaining_cached  INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
BEGIN
  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE subscriber_key = p_subscriber_key
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.subscriptions (subscriber_key, plan, monthly_credit_quota, cached_audits_used, status)
    VALUES (p_subscriber_key, 'free', 0, 1, 'active')
    RETURNING * INTO v_sub;
    RETURN QUERY SELECT true, v_sub.plan, v_sub.cached_audits_used, GREATEST(0, p_free_limit - v_sub.cached_audits_used);
    RETURN;
  END IF;

  IF v_sub.plan IN ('pro', 'agency') AND v_sub.status = 'active' AND (v_sub.valid_until IS NULL OR v_sub.valid_until >= now()) THEN
    RETURN QUERY SELECT true, v_sub.plan, v_sub.cached_audits_used, 999999;
    RETURN;
  END IF;

  IF v_sub.cached_audits_used >= p_free_limit THEN
    RETURN QUERY SELECT false, v_sub.plan, v_sub.cached_audits_used, 0;
    RETURN;
  END IF;

  UPDATE public.subscriptions
  SET cached_audits_used = v_sub.cached_audits_used + 1
  WHERE id = v_sub.id
  RETURNING * INTO v_sub;

  RETURN QUERY SELECT true, v_sub.plan, v_sub.cached_audits_used, GREATEST(0, p_free_limit - v_sub.cached_audits_used);
END;
$$;

ALTER TABLE public.credit_audit_log
  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_credit_audit_log_workspace ON public.credit_audit_log (workspace_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.get_telemetry_summary_scoped(p_workspace_id UUID DEFAULT NULL)
RETURNS TABLE (
  total_live_credits_spent BIGINT,
  total_credits_saved_by_cache BIGINT,
  cache_hit_count BIGINT,
  live_call_count BIGINT
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    COALESCE(SUM(CASE WHEN NOT cache_hit AND status_code = 200 THEN estimated_credits ELSE 0 END), 0)::BIGINT AS total_live_credits_spent,
    COALESCE(SUM(CASE WHEN cache_hit THEN estimated_credits ELSE 0 END), 0)::BIGINT AS total_credits_saved_by_cache,
    COALESCE(SUM(CASE WHEN cache_hit THEN 1 ELSE 0 END), 0)::BIGINT AS cache_hit_count,
    COALESCE(SUM(CASE WHEN NOT cache_hit THEN 1 ELSE 0 END), 0)::BIGINT AS live_call_count
  FROM public.credit_audit_log
  WHERE p_workspace_id IS NULL OR workspace_id = p_workspace_id;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INT, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, BIGINT) TO service_role;

REVOKE ALL ON FUNCTION public.consume_cached_audit_quota(TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_cached_audit_quota(TEXT, INT) TO service_role;

REVOKE ALL ON FUNCTION public.get_telemetry_summary_scoped(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_telemetry_summary_scoped(UUID) TO service_role;
