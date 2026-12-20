-- PROJ-1 · QA fixes for the brute-force protection (qa-report.md BUG-1, BUG-2, BUG-3).
--
-- BUG-1  Check and count were two steps, so parallel sign-ins all passed the check.
--        Now every attempt is counted in ONE statement before the password is checked:
--        the upsert locks the counter row, concurrent attempts get 1, 2, 3 … and
--        everything above the limit is refused. The sign-up hook uses the same step.
-- BUG-2  The source key came from a client-controlled header. The app runs on one
--        machine (no deployment, docs/PRD.md), so the honest source is that machine:
--        the database uses one fixed key 'login-quelle:lokal'. Revisit at /deploy.
-- BUG-3  anon could call the counters with any key it liked. Now anon can only count
--        a sign-in attempt for a syntactically valid e-mail address; the sign-up counter
--        and the raw counter are internal. Accepted residual risk (design.md): someone
--        holding the public key can still add rows for made-up addresses; they expire
--        after 24 hours (AC-21).

-- Only well-formed e-mail addresses as account keys, one fixed login source.
alter table public.auth_throttle
  add constraint auth_throttle_key_shape check (
    (key !~ '^login-konto:' or key ~ '^login-konto:[^@\s:]+@[^@\s:]+\.[^@\s:]+$')
    and (key !~ '^login-quelle:' or key = 'login-quelle:lokal')
  ) not valid;

-- Count one attempt and say whether it is over the limit — atomically (BUG-1).
-- A window that has run out starts over at 1. Internal: not callable from outside.
create function public.throttle_hit(p_key text)
returns table (blocked boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim record;
  rec record;
  window_end timestamptz;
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
        last_attempt_at = now()
  returning t.attempts, t.window_start into rec;

  window_end := rec.window_start + make_interval(secs => lim.window_seconds);
  if rec.attempts > lim.max_attempts then
    return query select true, ceil(extract(epoch from window_end - now()))::integer;
  else
    return query select false, 0;
  end if;
end;
$$;

revoke execute on function public.throttle_hit(text) from public, anon, authenticated;

-- The one entry point the app uses before checking a password (AC-9).
-- Counts the attempt for the account AND for the (single, local) source; blocked if either is.
create function public.throttle_login_attempt(p_email text)
returns table (blocked boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  email text := lower(trim(p_email));
  account record;
  source record;
begin
  if email is null or length(email) > 254 or email !~ '^[^@\s:]+@[^@\s:]+\.[^@\s:]+$' then
    raise exception 'invalid e-mail' using errcode = '22023';
  end if;

  select * into account from public.throttle_hit('login-konto:' || email);
  select * into source from public.throttle_hit('login-quelle:lokal');

  return query select
    account.blocked or source.blocked,
    greatest(account.retry_after_seconds, source.retry_after_seconds);
end;
$$;

revoke execute on function public.throttle_login_attempt(text) from public;
grant execute on function public.throttle_login_attempt(text) to anon, authenticated;

-- After a successful sign-in: clear the caller's own account counter and give the
-- successful attempt back to the source counter, so only failures use up the 20.
create or replace function public.throttle_reset_own()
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
  update public.auth_throttle
    set attempts = greatest(attempts - 1, 0)
    where key = 'login-quelle:lokal';
end;
$$;

-- Sign-up hook: the same single counting step (BUG-1). The 6th sign-up per hour is refused.
create or replace function public.hook_signup_throttle(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ip text := coalesce(event -> 'metadata' ->> 'ip_address', 'unbekannt');
  status record;
begin
  select * into status from public.throttle_hit('signup-quelle:' || ip);
  if status.blocked then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 429,
        'message', 'Zu viele Registrierungen, bitte später erneut versuchen'
      )
    );
  end if;
  return '{}'::jsonb;
end;
$$;

-- The old two-step functions are gone; nothing outside the database may choose a key (BUG-3).
drop function public.throttle_check(text);
drop function public.throttle_record_failure(text);

-- Old rows from the client-chosen source keys no longer fit the new key shape.
delete from public.auth_throttle where key like 'login-quelle:%' and key <> 'login-quelle:lokal';
delete from public.auth_throttle
  where key like 'login-konto:%' and key !~ '^login-konto:[^@\s:]+@[^@\s:]+\.[^@\s:]+$';
alter table public.auth_throttle validate constraint auth_throttle_key_shape;
