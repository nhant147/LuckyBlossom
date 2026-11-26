-- Lucky Blossom: participants scoped to an event.

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  employee_code text not null check (char_length(btrim(employee_code)) between 1 and 80),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 160),
  department text check (department is null or char_length(department) <= 160),
  is_eligible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Treat IDs as case-insensitive and ignore accidental surrounding whitespace.
create unique index participants_event_employee_code_uidx
  on public.participants (event_id, upper(btrim(employee_code)));
create index participants_event_eligible_name_idx
  on public.participants (event_id, is_eligible, full_name);

create trigger set_lucky_blossom_participant_updated_at
  before update on public.participants
  for each row execute function public.set_lucky_blossom_event_updated_at();

alter table public.participants enable row level security;

grant select, insert, update on public.participants to authenticated;
revoke all on public.participants from anon;

create policy "Lucky Blossom admins can manage participants"
  on public.participants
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
