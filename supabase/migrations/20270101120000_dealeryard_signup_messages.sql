-- DealerYard: keep a new buyer's message until they confirm their email.
--
-- Someone who writes to a dealer before they have an account has the message
-- saved here when they sign up. It's sent when they confirm their email, on
-- whichever device they open it, then removed. Anything older than 7 days is
-- deleted. Only the server can read or write it.
-- Adds one table; nothing existing is touched. Safe to run more than once.

create table if not exists public.signup_messages (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  advert_id  uuid not null references public.adverts(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

alter table public.signup_messages enable row level security;
revoke all on public.signup_messages from public, anon, authenticated;
grant select, insert, update, delete on public.signup_messages to service_role;

-- ── Check (one row) ─────────────────────────────────────────────────────────
-- Expect: saved 0, rls_on true, anon_reads false, users_read false, server_writes true.
select
  (select count(*) from public.signup_messages) as saved,
  (select relrowsecurity from pg_class where oid = 'public.signup_messages'::regclass) as rls_on,
  has_table_privilege('anon', 'public.signup_messages', 'select') as anon_reads,
  has_table_privilege('authenticated', 'public.signup_messages', 'select') as users_read,
  has_table_privilege('service_role', 'public.signup_messages', 'insert') as server_writes;
