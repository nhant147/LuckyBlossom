-- Lucky Blossom: authoritative draw reservations and committed winners.

-- These composite keys let the result tables enforce that related records
-- belong to the same event, round and participant.
alter table public.participants
  add constraint participants_event_id_id_key unique (event_id, id);
alter table public.prize_rounds
  add constraint prize_rounds_event_id_id_key unique (event_id, id);

create table public.game_draws (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid not null unique,
  event_id uuid not null references public.events (id),
  round_id uuid not null,
  participant_id uuid not null,
  draw_status text not null default 'reserved'
    check (draw_status in ('reserved', 'committed')),
  reserved_at timestamptz not null default pg_catalog.now(),
  committed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  constraint game_draws_event_round_fk
    foreign key (event_id, round_id)
    references public.prize_rounds (event_id, id),
  constraint game_draws_event_participant_fk
    foreign key (event_id, participant_id)
    references public.participants (event_id, id),
  constraint game_draws_event_id_round_participant_key
    unique (event_id, id, round_id, participant_id)
);

-- Only one unresolved animation may reserve a participant in an event at a time.
create unique index game_draws_one_reserved_per_event_uidx
  on public.game_draws (event_id)
  where draw_status = 'reserved';
create index game_draws_event_round_created_idx
  on public.game_draws (event_id, round_id, reserved_at desc);

create table public.game_winners (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  event_id uuid not null,
  round_id uuid not null,
  participant_id uuid not null,
  draw_id uuid not null unique,
  won_at timestamptz not null default pg_catalog.now(),
  constraint game_winners_event_round_fk
    foreign key (event_id, round_id)
    references public.prize_rounds (event_id, id),
  constraint game_winners_event_participant_fk
    foreign key (event_id, participant_id)
    references public.participants (event_id, id),
  constraint game_winners_draw_match_fk
    foreign key (event_id, draw_id, round_id, participant_id)
    references public.game_draws (event_id, id, round_id, participant_id),
  constraint game_winners_once_per_event_uidx
    unique (event_id, participant_id)
);

create index game_winners_event_round_idx
  on public.game_winners (event_id, round_id, won_at);

alter table public.game_draws enable row level security;
alter table public.game_winners enable row level security;

revoke all on public.game_draws, public.game_winners from anon, authenticated;
grant select on public.game_draws, public.game_winners to authenticated;

create policy "Lucky Blossom admins can read game draws"
  on public.game_draws
  for select
  to authenticated
  using (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce(((select auth.jwt()) -> 'app_metadata' -> 'roles') ? 'admin', false)
  );

create policy "Lucky Blossom admins can read game winners"
  on public.game_winners
  for select
  to authenticated
  using (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce(((select auth.jwt()) -> 'app_metadata' -> 'roles') ? 'admin', false)
  );

-- The request ID makes reservation retries safe when the initial response times out.
create function public.reserve_game_draw(
  p_event_id uuid,
  p_round_id uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_round public.prize_rounds%rowtype;
  v_draw public.game_draws%rowtype;
  v_participant_id uuid;
  v_available integer;
  v_winner_total integer;
  v_remaining integer;
  v_event_status text;
  v_result jsonb;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;

  if p_event_id is null or p_round_id is null or p_request_id is null then
    raise exception using errcode = '22023', message = 'EVENT_ROUND_AND_REQUEST_ID_REQUIRED';
  end if;

  select status into v_event_status from public.events where id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;
  if v_event_status = 'completed' then
    raise exception using errcode = 'P0001', message = 'EVENT_ALREADY_COMPLETED';
  end if;

  select * into v_round
    from public.prize_rounds
    where id = p_round_id and event_id = p_event_id
    for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'ROUND_NOT_FOUND';
  end if;

  select * into v_draw from public.game_draws where request_id = p_request_id;
  if found then
    if v_draw.event_id <> p_event_id or v_draw.round_id <> p_round_id then
      raise exception using errcode = '22023', message = 'REQUEST_ID_ALREADY_USED';
    end if;
    select pg_catalog.jsonb_build_object(
      'draw_id', d.id,
      'request_id', d.request_id,
      'event_id', d.event_id,
      'round_id', d.round_id,
      'participant_id', p.id,
      'participant_name', p.full_name,
      'department', p.department,
      'company', p.company,
      'draw_status', d.draw_status,
      'reserved_at', d.reserved_at,
      'committed_at', d.committed_at
    ) into v_result
    from public.game_draws d
    join public.participants p on p.id = d.participant_id and p.event_id = d.event_id
    where d.id = v_draw.id;
    return v_result;
  end if;

  if v_round.status = 'completed' then
    raise exception using errcode = 'P0001', message = 'ROUND_ALREADY_COMPLETED';
  end if;

  if exists (
    select 1 from public.prize_rounds earlier_round
    where earlier_round.event_id = p_event_id
      and earlier_round.round_number < v_round.round_number
      and earlier_round.status <> 'completed'
  ) then
    raise exception using errcode = 'P0001', message = 'PREVIOUS_ROUNDS_NOT_COMPLETED';
  end if;

  if exists (
    select 1 from public.game_draws
    where event_id = p_event_id and draw_status = 'reserved'
  ) then
    raise exception using errcode = '55P03', message = 'DRAW_ALREADY_IN_PROGRESS';
  end if;

  select pg_catalog.count(*)::integer into v_winner_total
    from public.game_winners
    where event_id = p_event_id and round_id = p_round_id;
  v_remaining := v_round.winner_count - v_winner_total;

  if v_remaining <= 0 then
    raise exception using errcode = 'P0001', message = 'ROUND_WINNER_LIMIT_REACHED';
  end if;

  select pg_catalog.count(*)::integer into v_available
    from public.participants p
    where p.event_id = p_event_id
      and p.is_eligible
      and not exists (
        select 1 from public.game_winners w
        where w.event_id = p_event_id and w.participant_id = p.id
      );

  if v_available < v_remaining then
    raise exception using
      errcode = 'P0001',
      message = 'NOT_ENOUGH_ELIGIBLE_PARTICIPANTS',
      detail = pg_catalog.format('available=%s required=%s', v_available, v_remaining);
  end if;

  select p.id into v_participant_id
    from public.participants p
    where p.event_id = p_event_id
      and p.is_eligible
      and not exists (
        select 1 from public.game_winners w
        where w.event_id = p_event_id and w.participant_id = p.id
      )
    order by pg_catalog.random()
    limit 1
    for update of p skip locked;

  if v_participant_id is null then
    raise exception using errcode = 'P0001', message = 'NO_ELIGIBLE_PARTICIPANTS';
  end if;

  insert into public.game_draws (request_id, event_id, round_id, participant_id, created_by)
    values (p_request_id, p_event_id, p_round_id, v_participant_id, auth.uid())
    returning * into v_draw;

  update public.prize_rounds
    set status = 'in_progress'
    where id = p_round_id and event_id = p_event_id;

  select pg_catalog.jsonb_build_object(
    'draw_id', d.id,
    'request_id', d.request_id,
    'event_id', d.event_id,
    'round_id', d.round_id,
    'participant_id', p.id,
    'participant_name', p.full_name,
    'department', p.department,
    'company', p.company,
    'draw_status', d.draw_status,
    'reserved_at', d.reserved_at,
    'committed_at', d.committed_at
  ) into v_result
  from public.game_draws d
  join public.participants p on p.id = d.participant_id and p.event_id = d.event_id
  where d.id = v_draw.id;

  return v_result;
end;
$function$;

-- Confirming by draw ID is idempotent and commits winner, draw and round status together.
create function public.confirm_game_draw(p_draw_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event_id uuid;
  v_draw public.game_draws%rowtype;
  v_round public.prize_rounds%rowtype;
  v_winner_total integer;
  v_winner_id uuid;
  v_result jsonb;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;

  if p_draw_id is null then
    raise exception using errcode = '22023', message = 'DRAW_ID_REQUIRED';
  end if;

  select event_id into v_event_id from public.game_draws where id = p_draw_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'DRAW_NOT_FOUND';
  end if;

  perform 1 from public.events where id = v_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;

  select * into v_draw from public.game_draws where id = p_draw_id for update;
  if v_draw.draw_status = 'committed' then
    select pg_catalog.jsonb_build_object(
      'draw_id', d.id,
      'event_id', w.event_id,
      'round_id', w.round_id,
      'participant_id', w.participant_id,
      'participant_name', p.full_name,
      'department', p.department,
      'company', p.company,
      'prize_name', r.prize_name,
      'winner_count', r.winner_count,
      'round_winner_total', (
        select pg_catalog.count(*)::integer from public.game_winners count_winners
        where count_winners.event_id = w.event_id and count_winners.round_id = w.round_id
      ),
      'round_status', r.status,
      'won_at', w.won_at
    ) into v_result
    from public.game_winners w
    join public.game_draws d on d.id = w.draw_id
    join public.participants p on p.id = w.participant_id and p.event_id = w.event_id
    join public.prize_rounds r on r.id = w.round_id and r.event_id = w.event_id
    where d.id = p_draw_id;
    return v_result;
  end if;

  if v_draw.draw_status <> 'reserved' then
    raise exception using errcode = 'P0001', message = 'DRAW_NOT_RESERVED';
  end if;

  select * into v_round
    from public.prize_rounds
    where id = v_draw.round_id and event_id = v_draw.event_id
    for update;
  if not found or v_round.status = 'completed' then
    raise exception using errcode = 'P0001', message = 'ROUND_ALREADY_COMPLETED';
  end if;

  select pg_catalog.count(*)::integer into v_winner_total
    from public.game_winners
    where event_id = v_draw.event_id and round_id = v_draw.round_id;
  if v_winner_total >= v_round.winner_count then
    raise exception using errcode = 'P0001', message = 'ROUND_WINNER_LIMIT_REACHED';
  end if;

  insert into public.game_winners (event_id, round_id, participant_id, draw_id)
    values (v_draw.event_id, v_draw.round_id, v_draw.participant_id, v_draw.id)
    returning id into v_winner_id;

  update public.game_draws
    set draw_status = 'committed', committed_at = pg_catalog.now()
    where id = v_draw.id;

  v_winner_total := v_winner_total + 1;
  if v_winner_total = v_round.winner_count then
    update public.prize_rounds
      set status = 'completed', completed_at = pg_catalog.now()
      where id = v_round.id and event_id = v_round.event_id;
  else
    update public.prize_rounds
      set status = 'in_progress'
      where id = v_round.id and event_id = v_round.event_id;
  end if;

  select pg_catalog.jsonb_build_object(
    'winner_id', w.id,
    'draw_id', d.id,
    'event_id', w.event_id,
    'round_id', w.round_id,
    'participant_id', w.participant_id,
    'participant_name', p.full_name,
    'department', p.department,
    'company', p.company,
    'prize_name', r.prize_name,
    'winner_count', r.winner_count,
    'round_winner_total', v_winner_total,
    'round_status', r.status,
    'won_at', w.won_at
  ) into v_result
  from public.game_winners w
  join public.game_draws d on d.id = w.draw_id
  join public.participants p on p.id = w.participant_id and p.event_id = w.event_id
  join public.prize_rounds r on r.id = w.round_id and r.event_id = w.event_id
  where w.id = v_winner_id;

  return v_result;
end;
$function$;

revoke all on function public.reserve_game_draw(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.confirm_game_draw(uuid) from public, anon, authenticated;
grant execute on function public.reserve_game_draw(uuid, uuid, uuid) to authenticated;
grant execute on function public.confirm_game_draw(uuid) to authenticated;
