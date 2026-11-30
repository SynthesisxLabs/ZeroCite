-- ZeroCite Migration 0004: Align handle_new_auth_user subscriber_key with workspace:<uuid>
-- Applied via Supabase MCP as fix_subscriber_key_trigger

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
  VALUES ('workspace:' || v_workspace_id::text, NEW.id, v_workspace_id, NEW.email, 'free', 0, 'active')
  ON CONFLICT (subscriber_key) DO NOTHING;

  RETURN NEW;
END;
$$;
