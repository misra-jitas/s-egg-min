-- =============================================================================
-- auth-module · 020_triggers
-- =============================================================================
-- Auth lifecycle triggers + demo-user helper.
-- =============================================================================

-- =========================================================
-- handle_new_auth_user
-- =========================================================
-- Bootstraps a public.profiles row when a new auth.users row appears.
-- CRITICAL: this trigger MUST NOT raise — if it does, every Supabase Auth
-- signup fails with a server error. We swallow exceptions and emit pg_notify
-- so ops can still detect issues.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  begin
    insert into public.profiles (id, email, full_name, role)
    values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data->>'full_name', ''),
      'member'
    )
    on conflict (id) do update set
      email = excluded.email
    where public.profiles.email is distinct from excluded.email;
  exception when others then
    -- Never block auth.users insert. Surface via NOTIFY for ops.
    perform pg_notify(
      'auth_trigger_error',
      format('handle_new_auth_user: %s (user_id=%s)', SQLERRM, new.id)
    );
  end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- =========================================================
-- handle_auth_user_email_change
-- =========================================================
-- Keep public.profiles.email in sync when auth.users.email changes.
create or replace function public.handle_auth_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.email is distinct from old.email then
    begin
      update public.profiles set email = new.email where id = new.id;
    exception when others then
      perform pg_notify(
        'auth_trigger_error',
        format('handle_auth_user_email_change: %s (user_id=%s)', SQLERRM, new.id)
      );
    end;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_change on auth.users;
create trigger on_auth_user_email_change
  after update of email on auth.users
  for each row execute function public.handle_auth_user_email_change();

-- =========================================================
-- prevent_self_role_escalation
-- =========================================================
-- A non-admin must not be able to promote themselves to admin or staff via a
-- direct UPDATE on public.profiles. Column-level grants restrict which
-- columns `authenticated` can write, but defense-in-depth: this trigger
-- rejects role/is_disabled changes unless the actor is an admin OR the change
-- is coming from service_role (which bypasses RLS and triggers get
-- session_user='postgres').
create or replace function public.tg_profiles_prevent_escalation()
returns trigger
language plpgsql
as $$
begin
  if (new.role is distinct from old.role) or (new.is_disabled is distinct from old.is_disabled) then
    -- service_role / postgres bypasses
    if current_setting('request.jwt.claim.role', true) = 'service_role' then
      return new;
    end if;
    -- admins may change role/is_disabled
    if public.is_admin() then
      return new;
    end if;
    raise exception 'role and is_disabled are admin-only fields'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_escalation on public.profiles;
create trigger profiles_prevent_escalation
  before update on public.profiles
  for each row execute function public.tg_profiles_prevent_escalation();

-- =========================================================
-- auth_create_demo_user
-- =========================================================
-- Idempotent helper for seed.sql. Creates a pre-verified user (skips email
-- confirmation) at the database level. Use ONLY for demo / fixture data —
-- real users must go through the application sign-up flow with email
-- verification.
--
-- Returns the user id (existing if email already present, new otherwise).
create or replace function public.auth_create_demo_user(
  p_email text,
  p_password text,
  p_role public.user_role default 'member',
  p_full_name text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_user_id uuid;
begin
  -- idempotent: if email exists, just bring profile in line and return.
  select id into v_user_id from auth.users where email = p_email;
  if v_user_id is not null then
    update public.profiles set
      full_name = case when p_full_name <> '' then p_full_name else full_name end,
      role = p_role
    where id = v_user_id;
    return v_user_id;
  end if;

  v_user_id := gen_random_uuid();

  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) values (
    v_user_id,
    '00000000-0000-0000-0000-000000000000'::uuid,
    'authenticated', 'authenticated',
    p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_full_name),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', p_email),
    'email', p_email, now(), now(), now()
  );

  -- Profile is normally bootstrapped by on_auth_user_created. We set
  -- role/full_name explicitly because that trigger always inserts as 'member'.
  update public.profiles set
    role = p_role,
    full_name = p_full_name
  where id = v_user_id;

  return v_user_id;
end;
$$;

revoke all on function public.auth_create_demo_user(text, text, public.user_role, text) from public;
grant execute on function public.auth_create_demo_user(text, text, public.user_role, text) to service_role;
