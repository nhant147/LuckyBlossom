-- Lucky Blossom: first application table.
-- Safe for the inspected empty public schema; this migration does not touch existing objects.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  organization_name text check (
    organization_name is null or char_length(organization_name) <= 160
  ),
  event_at timestamptz,
  description text check (description is null or char_length(description) <= 2000),
  status text not null default 'draft'
    check (status in ('draft', 'active', 'completed')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index events_created_at_idx on public.events (created_at desc);
create index events_status_idx on public.events (status);

create function public.set_lucky_blossom_event_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

revoke all on function public.set_lucky_blossom_event_updated_at() from public, anon, authenticated;

create trigger set_lucky_blossom_event_updated_at
  before update on public.events
  for each row execute function public.set_lucky_blossom_event_updated_at();

alter table public.events enable row level security;

grant select, insert, update on public.events to authenticated;
revoke all on public.events from anon;

create policy "Lucky Blossom admins can manage events"
  on public.events
  for all
  to authenticated
  using (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce(((select auth.jwt()) -> 'app_metadata' -> 'roles') ? 'admin', false)
  )
  with check (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce(((select auth.jwt()) -> 'app_metadata' -> 'roles') ? 'admin', false)
  );
