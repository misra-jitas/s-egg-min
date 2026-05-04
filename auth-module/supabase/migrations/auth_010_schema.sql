-- =============================================================================
-- auth-module · 010_schema
-- =============================================================================
-- Tables, types, helpers. No policies, no triggers (those are in 020/030).
-- Idempotent only on a fresh install. Once tables exist, do not re-run; write
-- a follow-up migration instead.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- =========================================================
-- Enums
-- =========================================================
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('admin', 'staff', 'member');
  end if;
end$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'auth_event') then
    create type public.auth_event as enum (
      'sign_in_success',
      'sign_in_failed',
      'sign_up_initiated',
      'sign_up_completed',
      'magic_link_requested',
      'magic_link_consumed',
      'password_reset_requested',
      'password_reset_completed',
      'password_changed',
      'email_verified',
      'sign_out',
      'role_changed',
      'account_disabled',
      'account_enabled',
      'rate_limited',
      'turnstile_failed',
      'honeypot_triggered'
    );
  end if;
end$$;

-- =========================================================
-- profiles
-- =========================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  role public.user_role not null default 'member',
  is_disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_email_idx on public.profiles (email);

alter table public.profiles enable row level security;

-- =========================================================
-- auth_audit_log
-- =========================================================
-- Append-only. Records every auth event whether or not it had a user.
-- Email is recorded even when user_id is null (e.g. sign-in for non-existent
-- account) so admins can detect probing.
create table if not exists public.auth_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  event public.auth_event not null,
  ip text,
  user_agent text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists auth_audit_log_user_idx on public.auth_audit_log (user_id, created_at desc);
create index if not exists auth_audit_log_event_idx on public.auth_audit_log (event, created_at desc);
create index if not exists auth_audit_log_email_idx on public.auth_audit_log (email, created_at desc);
create index if not exists auth_audit_log_ip_idx on public.auth_audit_log (ip, created_at desc);

alter table public.auth_audit_log enable row level security;

-- =========================================================
-- auth_rate_limit (sliding-window token bucket)
-- =========================================================
-- One row per key. The helper function rolls the window and increments. Server
-- actions call public.auth_rate_limit_hit() before doing the protected work.
create table if not exists public.auth_rate_limit (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.auth_rate_limit enable row level security;

-- =========================================================
-- Helpers — SECURITY DEFINER, search_path locked
-- =========================================================
-- Lesson from coto-seneca-b: never reference public.profiles INSIDE an RLS
-- policy on public.profiles — that's the recursion bug. SECURITY DEFINER
-- functions bypass RLS and break the loop.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role = 'admin' and not is_disabled from public.profiles where id = auth.uid()),
    false
  );
$$;

create or replace function public.is_staff_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role in ('admin','staff') and not is_disabled from public.profiles where id = auth.uid()),
    false
  );
$$;

create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Rate-limit hit. Returns true if allowed, false if over the limit.
-- Designed to be called from server actions via supabase.rpc(), authenticated
-- as service_role. The function itself is SECURITY DEFINER so it can write to
-- auth_rate_limit even though the table is RLS-locked.
create or replace function public.auth_rate_limit_hit(
  p_key text,
  p_max integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_count integer;
begin
  insert into public.auth_rate_limit as t (key, window_start, count, updated_at)
  values (p_key, v_now, 1, v_now)
  on conflict (key) do update set
    window_start = case
      when t.window_start < (v_now - make_interval(secs => p_window_seconds))
      then v_now
      else t.window_start
    end,
    count = case
      when t.window_start < (v_now - make_interval(secs => p_window_seconds))
      then 1
      else t.count + 1
    end,
    updated_at = v_now
  returning window_start, count into v_window_start, v_count;

  return v_count <= p_max;
end;
$$;

revoke all on function public.auth_rate_limit_hit(text, integer, integer) from public;
grant execute on function public.auth_rate_limit_hit(text, integer, integer) to service_role;

-- updated_at maintenance for profiles
create or replace function public.tg_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.tg_touch_updated_at();
