-- ZeroCite Migration 0003: Lock down SECURITY DEFINER & internal RPC EXECUTE privileges
-- Applied via Supabase MCP as lock_rpc_execute

REVOKE ALL ON FUNCTION public.get_telemetry_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_telemetry_summary() TO service_role;

REVOKE ALL ON FUNCTION public.consume_subscriber_credits(TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_subscriber_credits(TEXT, INT) TO service_role;

REVOKE ALL ON FUNCTION public.cleanup_expired_cache() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_cache() TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.is_workspace_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(UUID) TO authenticated, service_role;
