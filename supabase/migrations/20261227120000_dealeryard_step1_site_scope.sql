-- DealerYard step 1: one database, two sites.
--
-- Adds which site each advert and search alert belongs to, a seller type
-- on profiles, and a private table for dealers' business details.
--
-- RUN THIS BEFORE MERGING the dealeryard/01-site-scope branch. The new code
-- filters adverts by `site`; without this column (and its column grant) the
-- OwnerCars browse page, homepage and advert pages would return nothing.
--
-- Safe on the live OwnerCars data: every existing advert, alert and profile
-- takes the default ('ownercars' / 'private'), so OwnerCars is unchanged.
--
-- profiles already has an older account_type column ('buyer' / 'seller' /
-- 'both', default 'buyer') that no code reads. It is deliberately left as it
-- is; the dealer flag is a new column, seller_type.
-- Adding a NOT NULL column with a constant default doesn't rewrite the table.

-- ── adverts.site ─────────────────────────────────────────────────────────
alter table public.adverts
  add column if not exists site text not null default 'ownercars';

alter table public.adverts drop constraint if exists adverts_site_check;
alter table public.adverts
  add constraint adverts_site_check check (site in ('ownercars', 'dealeryard'));

create index if not exists adverts_site_status_published_idx
  on public.adverts (site, status, published_at desc);

-- Public reads use column-level grants (data_lockdown_step1), so the new
-- column must be granted or `.eq("site", …)` fails for the public role.
grant select (site) on public.adverts to anon, authenticated;

-- ── search_alerts.site ───────────────────────────────────────────────────
alter table public.search_alerts
  add column if not exists site text not null default 'ownercars';

alter table public.search_alerts drop constraint if exists search_alerts_site_check;
alter table public.search_alerts
  add constraint search_alerts_site_check check (site in ('ownercars', 'dealeryard'));

-- ── profiles.seller_type ─────────────────────────────────────────────────
-- 'trade' marks a dealer account. Profile writes are server-only already, so
-- nobody can make themselves a dealer (or stop being one) from the browser.
alter table public.profiles
  add column if not exists seller_type text not null default 'private';

alter table public.profiles drop constraint if exists profiles_seller_type_check;
alter table public.profiles
  add constraint profiles_seller_type_check check (seller_type in ('private', 'trade'));

-- ── dealer_profiles ──────────────────────────────────────────────────────
-- Business details a dealer gives at sign-up. Trading name and address are
-- shown on their adverts (a trader must be identifiable as one); the rest is
-- for approval checks. Written by the server only.
create table if not exists public.dealer_profiles (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  trading_name     text not null,
  legal_name       text,
  company_number   text,          -- null for sole traders and partnerships
  address_line1    text not null,
  address_line2    text,
  town             text not null,
  postcode         text not null,
  phone            text,
  website          text,
  status           text not null default 'pending',
  status_note      text,
  reviewed_at      timestamptz,
  reviewed_by      uuid references auth.users (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint dealer_profiles_status_check
    check (status in ('pending', 'approved', 'rejected', 'suspended'))
);

alter table public.dealer_profiles enable row level security;
alter table public.dealer_profiles force row level security;

-- New tables are open to the public roles by default; close this one.
revoke all on public.dealer_profiles from anon, authenticated;
grant select on public.dealer_profiles to authenticated;

drop policy if exists "Dealers can view their own dealer profile" on public.dealer_profiles;
create policy "Dealers can view their own dealer profile"
  on public.dealer_profiles for select to authenticated
  using (user_id = auth.uid());

-- ── Checks: run these after, each should say what's in the comment ─────────
-- Every existing advert is an OwnerCars advert (expect one row: ownercars, <your total>):
select site, count(*) from public.adverts group by site;

-- Every existing profile is private (expect one row: private, 25):
select seller_type, count(*) from public.profiles group by seller_type;

-- The old account_type rule is untouched (expect the buyer/seller/both CHECK):
select pg_get_constraintdef(oid) from pg_constraint where conname = 'profiles_account_type_check';

-- The public role can read the new column (expect true):
select has_column_privilege('anon', 'public.adverts', 'site', 'select');

-- The public role can't read dealer details (expect false, false):
select has_table_privilege('anon', 'public.dealer_profiles', 'select'),
       has_table_privilege('authenticated', 'public.dealer_profiles', 'insert');
