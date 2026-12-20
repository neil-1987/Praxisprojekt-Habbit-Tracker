-- PROJ-2 · Home location in the profile, for the weather card.
--
-- Three optional columns in public.profiles (AC-3, AC-5):
--   home_label      display name of the chosen place, e.g. "Frankfurt am Main, Hessen, Deutschland"
--   home_latitude   centre of that place from the place search (no GPS)
--   home_longitude
--
-- The database protects itself, also against calls that bypass the app:
--   * all three set or all three empty — never half a location, never a name with another
--     place's coordinates (EC-5)
--   * label trimmed, 1–200 characters; coordinates inside their valid ranges
-- No new access rule: the owner-only RLS of profiles from PROJ-1 ("owner can read",
-- "owner can update"; no insert/delete, nothing for anon) already covers these columns (AC-13).
-- The profile, and with it the location, is deleted together with the account (PROJ-1).
-- Not stored anywhere: the search term, result lists, weather data (AC-12).

alter table public.profiles
  add column home_label text,
  add column home_latitude double precision,
  add column home_longitude double precision;

alter table public.profiles
  add constraint profiles_home_all_or_nothing check (
    (home_label is null and home_latitude is null and home_longitude is null)
    or (home_label is not null and home_latitude is not null and home_longitude is not null)
  ),
  add constraint profiles_home_label_valid check (
    home_label is null or (home_label = btrim(home_label) and char_length(home_label) between 1 and 200)
  ),
  add constraint profiles_home_latitude_valid check (
    home_latitude is null or home_latitude between -90 and 90
  ),
  add constraint profiles_home_longitude_valid check (
    home_longitude is null or home_longitude between -180 and 180
  );

comment on column public.profiles.home_label is
  'PROJ-2: display name of the home location. Set together with the coordinates or not at all.';
comment on column public.profiles.home_latitude is
  'PROJ-2: latitude of the home location (centre of the place from the place search, no GPS).';
comment on column public.profiles.home_longitude is
  'PROJ-2: longitude of the home location (centre of the place from the place search, no GPS).';
