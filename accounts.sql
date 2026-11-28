create table if not exists public.travel_journals (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  revision bigint not null default 1 check (revision > 0),
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  primary key (owner, id)
);
alter table public.travel_journals enable row level security;
revoke all on public.travel_journals from public, anon, authenticated;
grant select, insert, update on public.travel_journals to authenticated;
drop policy if exists own_journals on public.travel_journals;
create policy own_journals on public.travel_journals for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
