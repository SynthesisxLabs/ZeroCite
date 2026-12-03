-- ZeroCite Migration 0006: Workspace Member RLS on Core Tables & Monthly Cached Quota Reset

-- 1. Update SELECT RLS policies on audit_runs, subscriptions, and scheduled_monitors
--    to allow workspace members (not just user_id owner).
ALTER POLICY "Users can read own audit_runs"
  ON public.audit_runs
  USING (
    (SELECT auth.uid()) = user_id
    OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id))
  );

ALTER POLICY "Users can read own subscriptions"
  ON public.subscriptions
  USING (
    (SELECT auth.uid()) = user_id
    OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id))
  );

ALTER POLICY "Users can read own scheduled_monitors"
  ON public.scheduled_monitors
  USING (
    (SELECT auth.uid()) = user_id
    OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id))
  );

-- 2. Reset free monthly cached_audits_used automatically at the start of a new UTC month.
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
  v_sub          public.subscriptions%ROWTYPE;
  v_current_used INT;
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

  v_current_used := CASE
    WHEN date_trunc('month', v_sub.updated_at) < date_trunc('month', now()) THEN 0
    ELSE v_sub.cached_audits_used
  END;

  IF v_current_used >= p_free_limit THEN
    RETURN QUERY SELECT false, v_sub.plan, v_current_used, 0;
    RETURN;
  END IF;

  UPDATE public.subscriptions
  SET cached_audits_used = v_current_used + 1
  WHERE id = v_sub.id
  RETURNING * INTO v_sub;

  RETURN QUERY SELECT true, v_sub.plan, v_sub.cached_audits_used, GREATEST(0, p_free_limit - v_sub.cached_audits_used);
END;
$$;
