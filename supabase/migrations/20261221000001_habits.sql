-- PROJ-3 · Habits and their daily completions.
--
-- habits            one daily habit, owned by one account (AC-3, AC-6, AC-7, AC-11)
-- habit_completions "habit X was done on day Y", at most one per habit and day (EC-1)
--
-- The database protects itself, also against calls that bypass the app:
--   * owner-only Row Level Security on both tables (AC-11)
--   * the owner is a column default (auth.uid()), never chosen by the client
--   * a completion can only hang off a habit of the same owner (composite foreign key)
--   * completions are only created and removed for "today" in Europe/Berlin (no back-filling, EC-6)
--   * at most 20 habits per account, also under concurrent inserts (AC-5, EC-4)
-- Deleting an account cascades to habits, deleting a habit cascades to its completions.

-- ---------------------------------------------------------------------------
-- habits
-- ---------------------------------------------------------------------------
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null
    constraint habits_name_valid check (name = btrim(name) and char_length(name) between 1 and 50),
  is_outdoor boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- target of the composite foreign key from habit_completions
  constraint habits_id_user_id_key unique (id, user_id)
);

comment on table public.habits is
  'PROJ-3: one daily habit per row, owner-only. Max 20 per account. Deleted with the account.';

create index habits_user_id_created_at_idx on public.habits (user_id, created_at);

alter table public.habits enable row level security;

create policy "habits: owner can read"
  on public.habits for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "habits: owner can create"
  on public.habits for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "habits: owner can update"
  on public.habits for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "habits: owner can delete"
  on public.habits for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Reuse the updated_at trigger function from PROJ-1.
create trigger habits_set_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

-- At most 20 habits per account (AC-5, EC-4). The owner's profile row is locked for the
-- rest of the transaction, so two concurrent inserts are counted one after the other.
-- Raises SQLSTATE 'HT001', which the app turns into "Maximal 20 Gewohnheiten".
create function public.enforce_habit_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where id = new.user_id for update;

  if (select count(*) from public.habits where user_id = new.user_id) >= 20 then
    raise exception 'habit limit reached' using errcode = 'HT001';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_habit_limit() from public, anon, authenticated;

create trigger habits_enforce_limit
  before insert on public.habits
  for each row execute function public.enforce_habit_limit();

-- ---------------------------------------------------------------------------
-- habit_completions
-- ---------------------------------------------------------------------------
create table public.habit_completions (
  habit_id uuid not null,
  user_id uuid not null default auth.uid(),
  completed_on date not null default ((now() at time zone 'Europe/Berlin')::date),
  created_at timestamptz not null default now(),
  -- at most one completion per habit and day (EC-1)
  primary key (habit_id, completed_on),
  -- the completion's owner is always the habit's owner (AC-11)
  constraint habit_completions_habit_fkey
    foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

comment on table public.habit_completions is
  'PROJ-3: one row per habit and day it was done. Only "today" (Europe/Berlin) can be added or removed.';

-- RLS filter column. The cascade lookup by habit_id uses the primary key's leading column.
create index habit_completions_user_id_idx on public.habit_completions (user_id);

alter table public.habit_completions enable row level security;

create policy "habit_completions: owner can read"
  on public.habit_completions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "habit_completions: owner can complete today"
  on public.habit_completions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and completed_on = (now() at time zone 'Europe/Berlin')::date
  );

create policy "habit_completions: owner can undo today"
  on public.habit_completions for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and completed_on = (now() at time zone 'Europe/Berlin')::date
  );

-- No update policy: a completion is never changed, only added or removed.
