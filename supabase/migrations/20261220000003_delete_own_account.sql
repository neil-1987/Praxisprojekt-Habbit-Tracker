-- PROJ-1 · Account deletion (AC-18, AC-22, EC-5).
--
-- Deletes exactly the caller's own account — there is no parameter, so it can never
-- target someone else. Everything that belongs to the account hangs off auth.users with
-- "on delete cascade" (profiles now, habits and completions in PROJ-3), so a single
-- statement removes all of it or, if it fails, nothing.

create function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
