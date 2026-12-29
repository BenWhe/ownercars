-- DealerYard step 3: dealer sign-up and approval.
--
-- Adds four columns to dealer_profiles (created in step 1, still empty).
-- Nothing else changes: no existing table, row, policy or grant is touched.
-- Safe to run more than once.

alter table public.dealer_profiles
  add column if not exists business_type  text,
  -- What Companies House said at sign-up (company name, status, office…),
  -- or why the check couldn't run. Shown to the reviewer.
  add column if not exists companies_house jsonb,
  -- Where the sign-up came from, for the reviewer and the sign-up rate limit.
  add column if not exists signup_ip      text,
  add column if not exists signup_country text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'dealer_profiles_business_type_check'
  ) then
    alter table public.dealer_profiles
      add constraint dealer_profiles_business_type_check
      check (business_type is null or business_type in ('company', 'sole_trader', 'partnership'));
  end if;
end $$;

-- The review queue lists by status, newest first; the rate limit counts by IP.
create index if not exists dealer_profiles_status_created_idx
  on public.dealer_profiles (status, created_at desc);
create index if not exists dealer_profiles_signup_ip_idx
  on public.dealer_profiles (signup_ip, created_at desc);

-- ── Check (one row; the editor shows the last result) ───────────────────────
-- Expect: new_columns 4, dealers 0, anon_reads false, users_insert false.
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'dealer_profiles'
      and column_name in ('business_type', 'companies_house', 'signup_ip', 'signup_country')) as new_columns,
  (select count(*) from public.dealer_profiles) as dealers,
  has_table_privilege('anon', 'public.dealer_profiles', 'select') as anon_reads,
  has_table_privilege('authenticated', 'public.dealer_profiles', 'insert') as users_insert;
