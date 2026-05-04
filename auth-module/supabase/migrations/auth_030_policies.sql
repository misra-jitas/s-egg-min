-- =============================================================================
-- auth-module · 030_policies
-- =============================================================================
-- RLS policies + column grants. All admin checks go through is_admin() — never
-- inline `EXISTS (... FROM profiles ...)` (recursion bug).
-- =============================================================================

-- =========================================================
-- profiles
-- =========================================================
-- READ:
--   self: own row
--   admin: all rows
-- WRITE (INSERT):
--   self only — but the on_auth_user_created trigger normally creates the row;
--   self insert is here as a safety net for clients that prefer explicit insert.
-- WRITE (UPDATE):
--   self: own row, but only writable columns (full_name) — enforced by column
--   grants below + the prevent_escalation trigger.
--   admin: all rows, all columns.
-- WRITE (DELETE):
--   admin only.

drop policy if exists "profiles: self select" on public.profiles;
create policy "profiles: self select"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles: admin select all" on public.profiles;
create policy "profiles: admin select all"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "profiles: self insert" on public.profiles;
create policy "profiles: self insert"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'member' and is_disabled = false);

drop policy if exists "profiles: self update" on public.profiles;
create policy "profiles: self update"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles: admin update all" on public.profiles;
create policy "profiles: admin update all"
  on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "profiles: admin delete" on public.profiles;
create policy "profiles: admin delete"
  on public.profiles for delete
  using (public.is_admin());

-- Column-level defense: authenticated users can only write profile cosmetic
-- fields. role / is_disabled / email are restricted. service_role bypasses
-- column grants entirely (Supabase setup), so admin server actions still work.
revoke update on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

-- =========================================================
-- auth_audit_log
-- =========================================================
-- READ:  admin only.
-- WRITE: no policy — only service_role (which bypasses RLS) can insert. This
--        is intentional. Server actions write through the service-role client.
drop policy if exists "audit: admin select" on public.auth_audit_log;
create policy "audit: admin select"
  on public.auth_audit_log for select
  using (public.is_admin());

revoke all on public.auth_audit_log from anon, authenticated;
grant select on public.auth_audit_log to authenticated;  -- gated by RLS above

-- =========================================================
-- auth_rate_limit
-- =========================================================
-- READ:  admin only (mostly for debugging).
-- WRITE: no policy — only auth_rate_limit_hit() (SECURITY DEFINER) and
--        service_role can write.
drop policy if exists "rate_limit: admin select" on public.auth_rate_limit;
create policy "rate_limit: admin select"
  on public.auth_rate_limit for select
  using (public.is_admin());

revoke all on public.auth_rate_limit from anon, authenticated;
grant select on public.auth_rate_limit to authenticated;

-- =========================================================
-- Sanity checks
-- =========================================================
-- These won't fail the migration but make intent visible if someone reads it.
-- (No assertions — Postgres has no migration-time assert primitive.)
comment on table public.profiles is 'User profile, 1:1 with auth.users. Role is admin-only writable.';
comment on table public.auth_audit_log is 'Append-only auth events. Admin-read, service-role-write.';
comment on table public.auth_rate_limit is 'Sliding-window rate limiter. Read by admin, written via auth_rate_limit_hit().';
comment on function public.is_admin() is 'SECURITY DEFINER — use inside RLS predicates instead of EXISTS-on-profiles to avoid recursion.';
comment on function public.auth_create_demo_user(text, text, public.user_role, text) is 'Idempotent demo user helper. Pre-verified email. SEED ONLY — not for real signups.';
