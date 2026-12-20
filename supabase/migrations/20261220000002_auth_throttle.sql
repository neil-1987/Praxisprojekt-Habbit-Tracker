-- PROJ-1 · Brute-force protection (AC-9, AC-10) with a bounded retention (AC-21).
--
-- Counters live in a table nobody can read directly (RLS on, no policy, no grants).
-- The app reaches them only through the functions below; the limits are fixed here,
-- per key prefix, so a caller cannot choose its own.
--
--   login-konto:<email>   5 failed sign-ins per 15 minutes
--   login-quelle:<ip>    20 failed sign-ins per 15 minutes
--   signup-quelle:<ip>    5 sign-ups per 60 minutes (counted by the Auth hook)

create table public.auth_throttle (
  key text primary key
    check (key ~ '^(login-konto|login-quelle|signup-quelle):.+$' and length(key) <= 320),
  attempts integer not null default 0 check (attempts >= 0),
  window_start timestamptz not null default now(),
  last_attempt_at timestamptz not null default now()
);

comment on table public.auth_throttle is
  'Sign-in/sign-up throttle counters (e-mail or IP). Rows older than 23h are deleted hourly.';

alter table public.auth_throttle enable row level security;
revoke all on table public.auth_throttle from public, anon, authenticated;

-- Fixed limits per key prefix. Unknown prefixes raise an error.
create function public.throttle_limits(p_key text, out max_attempts integer, out window_seconds integer)
language plpgsql
immutable
set search_path = ''
as $$
begin
  case split_part(p_key, ':', 1)
    when 'login-konto' then max_attempts := 5; window_seconds := 900;
    when 'login-quelle' then max_attempts := 20; window_seconds := 900;
    when 'signup-quelle' then max_attempts := 5; window_seconds := 3600;
    else raise exception 'unknown throttle key' using errcode = '22023';
  end case;
end;
$$;

revoke execute on function public.throttle_limits(text) from public, anon, authenticated;

-- Is this key currently blocked? Returns only blocked yes/no and the seconds until release.
create function public.throttle_check(p_key text)
returns table (blocked boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim record;
  rec public.auth_throttle%rowtype;
  window_end timestamptz;
begin
  select * into lim from public.throttle_limits(p_key);
  select * into rec from public.auth_throttle t where t.key = p_key;

  if not found then
    return query select false, 0;
    return;
  end if;

  window_end := rec.window_start + make_interval(secs => lim.window_seconds);
  if window_end <= now() or rec.attempts < lim.max_attempts then
    return query select false, 0;
  else
    return query select true, ceil(extract(epoch from window_end - now()))::integer;
  end if;
end;
$$;

-- Count one failed attempt. A window that has run out starts over at 1.
create function public.throttle_record_failure(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim record;
begin
  select * into lim from public.throttle_limits(p_key);

  insert into public.auth_throttle as t (key, attempts, window_start, last_attempt_at)
  values (p_key, 1, now(), now())
  on conflict (key) do update
    set attempts = case
          when t.window_start + make_interval(secs => lim.window_seconds) <= now() then 1
          else t.attempts + 1
        end,
        window_start = case
          when t.window_start + make_interval(secs => lim.window_seconds) <= now() then now()
          else t.window_start
        end,
        last_attempt_at = now();
end;
$$;

-- After a successful sign-in: clear the per-account counter of the caller's own e-mail.
-- Only for signed-in users, and only for themselves, so it cannot be used to lift
-- someone else's lock.
create function public.throttle_reset_own()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  own_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or own_email is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from public.auth_throttle where key = 'login-konto:' || own_email;
end;
$$;

revoke execute on function public.throttle_check(text) from public;
revoke execute on function public.throttle_record_failure(text) from public;
revoke execute on function public.throttle_reset_own() from public, anon;
grant execute on function public.throttle_check(text) to anon, authenticated;
grant execute on function public.throttle_record_failure(text) to anon, authenticated;
grant execute on function public.throttle_reset_own() to authenticated;

-- Supabase Auth "Before User Created" hook: at most 5 sign-ups per source IP per hour.
-- Enable it in the dashboard: Authentication → Hooks → Before User Created → Postgres →
-- public.hook_signup_throttle (tasks.md T9). It counts before it allows, so the 6th is refused.
create function public.hook_signup_throttle(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ip text := coalesce(event -> 'metadata' ->> 'ip_address', 'unbekannt');
  k text := 'signup-quelle:' || ip;
  status record;
begin
  select * into status from public.throttle_check(k);
  if status.blocked then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 429,
        'message', 'Zu viele Registrierungen, bitte später erneut versuchen'
      )
    );
  end if;

  perform public.throttle_record_failure(k);
  return '{}'::jsonb;
end;
$$;

revoke execute on function public.hook_signup_throttle(jsonb) from public, anon, authenticated;
grant execute on function public.hook_signup_throttle(jsonb) to supabase_auth_admin;

-- Retention (AC-21): hourly cleanup keeps every row younger than 24 hours.
create extension if not exists pg_cron;

select cron.schedule(
  'auth-throttle-cleanup',
  '0 * * * *',
  $$delete from public.auth_throttle where last_attempt_at < now() - interval '23 hours'$$
);
