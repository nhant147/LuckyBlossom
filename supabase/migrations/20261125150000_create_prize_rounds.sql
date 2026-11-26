-- Lucky Blossom prize configuration per event.

create table public.prize_rounds (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  round_number integer not null check (round_number > 0),
  prize_name text not null check (char_length(btrim(prize_name)) between 1 and 160),
  winner_count integer not null check (winner_count > 0),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint prize_rounds_event_round_number_key
    unique (event_id, round_number)
    deferrable initially immediate
);

create index prize_rounds_event_order_idx
  on public.prize_rounds (event_id, round_number);

create trigger set_lucky_blossom_prize_round_updated_at
  before update on public.prize_rounds
  for each row execute function public.set_lucky_blossom_event_updated_at();

alter table public.prize_rounds enable row level security;

grant select, insert, update on public.prize_rounds to authenticated;
revoke all on public.prize_rounds from anon;

create policy "Lucky Blossom admins can manage prize rounds"
  on public.prize_rounds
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

-- Atomically re-number all prize rounds so swaps cannot collide with the unique order key.
create function public.reorder_prize_rounds(p_event_id uuid, p_round_ids uuid[])
returns void
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  expected_count integer;
  id_count integer;
  order_offset integer;
begin
  if p_event_id is null or p_round_ids is null or cardinality(p_round_ids) = 0 then
    raise exception 'A non-empty event and round list is required.';
  end if;

  id_count := cardinality(p_round_ids);
  if (select count(distinct requested.round_id)
      from unnest(p_round_ids) as requested(round_id)) <> id_count then
    raise exception 'The round list contains duplicate IDs.';
  end if;

  select count(*)::integer, coalesce(max(round_number), 0)::integer
    into expected_count, order_offset
    from public.prize_rounds
    where event_id = p_event_id;

  perform 1
    from public.prize_rounds
    where event_id = p_event_id
    order by id
    for update;

  if expected_count <> id_count or (
    select count(*) from public.prize_rounds
    where event_id = p_event_id and id = any(p_round_ids)
  ) <> expected_count then
    raise exception 'The round list does not match the event.';
  end if;

  set constraints prize_rounds_event_round_number_key deferred;
  order_offset := order_offset + id_count + 1;

  update public.prize_rounds
    set round_number = round_number + order_offset
    where event_id = p_event_id;

  update public.prize_rounds as prize
    set round_number = requested.ordinality::integer
    from unnest(p_round_ids) with ordinality as requested(round_id, ordinality)
    where prize.id = requested.round_id and prize.event_id = p_event_id;
end;
$function$;

revoke all on function public.reorder_prize_rounds(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_prize_rounds(uuid, uuid[]) to authenticated;
