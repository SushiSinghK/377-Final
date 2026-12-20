-- Run once in the Supabase SQL editor for the DealScope project.
create table if not exists public.dealscope_deals (
  owner text not null check (owner ~ '^[a-f0-9]{64}$'),
  zpid text not null check (zpid ~ '^[0-9]{1,16}$'),
  deal jsonb not null check (jsonb_typeof(deal) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (owner, zpid)
);
alter table public.dealscope_deals enable row level security;
revoke all on public.dealscope_deals from anon, authenticated;
grant select, insert, update, delete on public.dealscope_deals to service_role;

-- A publishable key can only read or modify rows in its supplied session.
-- Express generates the random browser token and supplies its SHA-256 digest.
grant select, insert, update, delete on public.dealscope_deals to anon;
drop policy if exists dealscope_session on public.dealscope_deals;
create policy dealscope_session on public.dealscope_deals
  for all to anon
  using (owner = (select current_setting('request.headers', true)::json ->> 'x-dealscope-owner'))
  with check (owner = (select current_setting('request.headers', true)::json ->> 'x-dealscope-owner'));
