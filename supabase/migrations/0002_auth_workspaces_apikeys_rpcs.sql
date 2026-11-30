-- ZeroCite Migration 0002: Auth Profiles, Workspaces, API Keys, Atomic Quota & Telemetry RPCs
-- Applied via Supabase MCP as auth_workspaces_apikeys_rpcs

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id                    UUID         PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email                 TEXT,
  full_name             TEXT,
  avatar_url            TEXT,
  default_workspace_id  UUID,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspaces (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT         NOT NULL UNIQUE,
  name        TEXT         NOT NULL,
  owner_id    UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id  UUID         NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id       UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role          TEXT         NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_members (user_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_profiles_default_workspace') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT fk_profiles_default_workspace
      FOREIGN KEY (default_workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.api_keys (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  UUID         NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_by    UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  name          TEXT         NOT NULL,
  key_prefix    TEXT         NOT NULL,
  key_hash      TEXT         NOT NULL UNIQUE,
  last_used_at  TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_api_keys_workspace ON public.api_keys (workspace_id, created_at DESC);

ALTER TABLE public.audit_runs ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_audit_runs_workspace_id ON public.audit_runs (workspace_id, created_at DESC);

ALTER TABLE public.billing_orders ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_billing_orders_workspace_id ON public.billing_orders (workspace_id, created_at DESC);

ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_subscriptions_workspace_id ON public.subscriptions (workspace_id);

ALTER TABLE public.scheduled_monitors ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_scheduled_monitors_workspace_id ON public.scheduled_monitors (workspace_id, enabled);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_profiles_updated_at') THEN
    CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_workspaces_updated_at') THEN
    CREATE TRIGGER trg_workspaces_updated_at BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_billing_orders_updated_at') THEN
    CREATE TRIGGER trg_billing_orders_updated_at BEFORE UPDATE ON public.billing_orders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_subscriptions_updated_at') THEN
    CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_scheduled_monitors_updated_at') THEN
    CREATE TRIGGER trg_scheduled_monitors_updated_at BEFORE UPDATE ON public.scheduled_monitors FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_workspace_id UUID;
  v_slug TEXT;
BEGIN
  v_slug := 'ws-' || substr(replace(NEW.id::text, '-', ''), 1, 12);

  INSERT INTO public.workspaces (slug, name, owner_id)
  VALUES (v_slug, COALESCE(split_part(NEW.email, '@', 1), 'Personal') || '''s Workspace', NEW.id)
  RETURNING id INTO v_workspace_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_workspace_id, NEW.id, 'owner')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  INSERT INTO public.profiles (id, email, full_name, avatar_url, default_workspace_id)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'avatar_url',
    v_workspace_id
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.subscriptions (subscriber_key, user_id, workspace_id, customer_email, plan, monthly_credit_quota, status)
  VALUES ('user:' || NEW.id::text, NEW.id, v_workspace_id, NEW.email, 'free', 0, 'active')
  ON CONFLICT (subscriber_key) DO NOTHING;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created') THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members m
    WHERE m.workspace_id = p_workspace_id
      AND m.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.get_telemetry_summary()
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
  FROM public.credit_audit_log;
$$;

CREATE OR REPLACE FUNCTION public.consume_subscriber_credits(
  p_subscriber_key TEXT,
  p_credits INT
)
RETURNS TABLE (
  allowed BOOLEAN,
  plan TEXT,
  monthly_credit_quota INT,
  credits_used_this_period INT,
  remaining_credits INT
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
    RETURN QUERY SELECT false, 'free'::TEXT, 0, 0, 0;
    RETURN;
  END IF;

  IF v_sub.status <> 'active' OR (v_sub.valid_until IS NOT NULL AND v_sub.valid_until < now()) THEN
    RETURN QUERY SELECT false, v_sub.plan, v_sub.monthly_credit_quota, v_sub.credits_used_this_period, 0;
    RETURN;
  END IF;

  IF (v_sub.credits_used_this_period + p_credits) > v_sub.monthly_credit_quota THEN
    RETURN QUERY SELECT
      false,
      v_sub.plan,
      v_sub.monthly_credit_quota,
      v_sub.credits_used_this_period,
      GREATEST(0, v_sub.monthly_credit_quota - v_sub.credits_used_this_period);
    RETURN;
  END IF;

  UPDATE public.subscriptions
  SET credits_used_this_period = v_sub.credits_used_this_period + GREATEST(0, p_credits)
  WHERE id = v_sub.id
  RETURNING * INTO v_sub;

  RETURN QUERY SELECT
    true,
    v_sub.plan,
    v_sub.monthly_credit_quota,
    v_sub.credits_used_this_period,
    GREATEST(0, v_sub.monthly_credit_quota - v_sub.credits_used_this_period);
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_cache()
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted BIGINT;
BEGIN
  DELETE FROM public.cache_entries
  WHERE expires_at IS NOT NULL AND expires_at < now();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_telemetry_summary() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.consume_subscriber_credits(TEXT, INT) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cleanup_expired_cache() FROM anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can read own profile') THEN
    CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can update own profile') THEN
    CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'workspaces' AND policyname = 'Members can read workspaces') THEN
    CREATE POLICY "Members can read workspaces" ON public.workspaces FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()) OR public.is_workspace_member(id));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'workspace_members' AND policyname = 'Members can read workspace_members') THEN
    CREATE POLICY "Members can read workspace_members" ON public.workspace_members FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR public.is_workspace_member(workspace_id));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'api_keys' AND policyname = 'Members can read api_keys') THEN
    CREATE POLICY "Members can read api_keys" ON public.api_keys FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'billing_orders' AND policyname = 'Users can read own billing_orders') THEN
    CREATE POLICY "Users can read own billing_orders" ON public.billing_orders FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id)));
  END IF;
END $$;
