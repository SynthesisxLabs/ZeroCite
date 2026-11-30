# Supabase Migrations

This folder contains ZeroCite's Supabase SQL migration files.

## Migration Files

| File | Description |
|---|---|
| `0001_init_zerocite.sql` | **Applied (`init_zerocite`):** `cache_entries`, `credit_audit_log`, `audit_runs`, `billing_orders`, `subscriptions`, `scheduled_monitors` |
| `0002_auth_workspaces_apikeys_rpcs.sql` | **Applied (`auth_workspaces_apikeys_rpcs`):** `profiles`, `workspaces`, `workspace_members`, `api_keys`, signup trigger, atomic quota & telemetry RPCs, strict RLS |
| `0003_lock_rpc_execute.sql` | **Applied (`lock_rpc_execute`):** locks internal RPCs & trigger functions to `service_role` only |
| `0004_fix_subscriber_key_trigger.sql` | **Applied (`fix_subscriber_key_trigger`):** sets signup subscription `subscriber_key` to `'workspace:' || workspace_id` |
| `0005_rate_limits_cached_quota_and_scoped_telemetry.sql` | **Applied (`rate_limits_cached_quota_and_scoped_telemetry`):** Postgres `api_rate_limits` RPC, free 5 cached/mo quota RPC, scoped telemetry |

## Connected Project (MCP-Verified)

| Field | Value |
|---|---|
| **Organization** | `citeDiff` (`gxtrgndlrujgyavkljmr`) |
| **Project ID** | `aebysbidihkrwfsclhnc` |
| **Region** | `ap-northeast-2` (Seoul) |
| **DB Host** | `db.aebysbidihkrwfsclhnc.supabase.co` |
| **Pooler (serverless)** | `aws-0-ap-northeast-2.pooler.supabase.com:6543?pgbouncer=true` |
| **Postgres Version** | `17.12.0.002` |
| **Status** | `ACTIVE_HEALTHY` |

## Applying Migrations

```bash
# Install Supabase CLI
npm install -g supabase

# Apply migrations to the connected project
supabase db push --db-url "postgresql://postgres.[ref]:[password]@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true"
```

> **Note:** Always use the **Supavisor transaction pooler** URL (`port 6543`, `?pgbouncer=true`) for serverless functions. Use the direct DB host only for migrations via Supabase CLI.

## Security Rules
* `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS — server-only, never `NEXT_PUBLIC_*`.
* `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable) respects RLS — safe for browser SDK.
* See `AGENTS.md` §6 for full Supabase security rules.
