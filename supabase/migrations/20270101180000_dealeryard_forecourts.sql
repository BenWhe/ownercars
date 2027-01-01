-- DealerYard: each dealer's own page, and counts of views and calls.
--
-- dealer_forecourts: the page's web address, colour, logo and wording.
-- dealer_counts: how many times a car or page was viewed, or its call button
-- pressed, per day. Totals only: nothing about who looked.
-- Adds two tables and one function; nothing existing is touched. Only the
-- server can read or write them. Safe to run more than once.

create table if not exists public.dealer_forecourts (
  user_id     uuid primary key references public.dealer_profiles(user_id) on delete cascade,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  colour      text not null default 'forest',
  logo_url    text,
  about       text check (char_length(about) <= 1000),
  hours       text check (char_length(hours) <= 300),
  results_emailed_on date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.dealer_counts (
  subject   uuid not null,                -- the advert, or the dealer for their page
  seller_id uuid not null references public.dealer_profiles(user_id) on delete cascade,
  kind      text not null check (kind in ('page', 'view', 'call')),
  day       date not null default (now() at time zone 'Europe/London')::date,
  n         integer not null default 1,
  primary key (subject, kind, day)
);
create index if not exists dealer_counts_seller_day on public.dealer_counts (seller_id, day);

alter table public.dealer_forecourts enable row level security;
alter table public.dealer_counts enable row level security;
revoke all on public.dealer_forecourts, public.dealer_counts from public, anon, authenticated;
grant select, insert, update, delete on public.dealer_forecourts, public.dealer_counts to service_role;

-- Adds one to today's total in a single step, so none are lost when busy.
create or replace function public.count_dealer_event(p_subject uuid, p_seller uuid, p_kind text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.dealer_counts as c (subject, seller_id, kind) values (p_subject, p_seller, p_kind)
  on conflict (subject, kind, day) do update set n = c.n + 1;
$$;
revoke all on function public.count_dealer_event(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.count_dealer_event(uuid, uuid, text) to service_role;

-- ── Check (one row) ─────────────────────────────────────────────────────────
-- Expect: rls_on true, public_reads false, public_counts false, server_ok true.
select
  (select bool_and(relrowsecurity) from pg_class
     where oid in ('public.dealer_forecourts'::regclass, 'public.dealer_counts'::regclass)) as rls_on,
  has_table_privilege('anon', 'public.dealer_forecourts', 'select')
    or has_table_privilege('authenticated', 'public.dealer_counts', 'select') as public_reads,
  has_function_privilege('anon', 'public.count_dealer_event(uuid, uuid, text)', 'execute') as public_counts,
  has_table_privilege('service_role', 'public.dealer_counts', 'insert')
    and has_function_privilege('service_role', 'public.count_dealer_event(uuid, uuid, text)', 'execute') as server_ok;
