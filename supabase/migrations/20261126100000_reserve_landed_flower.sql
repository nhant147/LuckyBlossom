-- Reserve the flower that physically stops under the 12 o'clock pointer.
-- The client now sends that participant only after the wheel has stopped.

create function public.reserve_game_draw_for_participant(
  p_event_id uuid,
  p_round_id uuid,
  p_request_id uuid,
  p_participant_id uuid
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

  if p_event_id is null or p_round_id is null or p_request_id is null or p_participant_id is null then
    raise exception using errcode = '22023', message = 'EVENT_ROUND_REQUEST_AND_PARTICIPANT_REQUIRED';
  end if;

  select status into v_event_status
    from public.events where id = p_event_id for update;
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
    if v_draw.event_id <> p_event_id
      or v_draw.round_id <> p_round_id
      or v_draw.participant_id <> p_participant_id then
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
    where p.id = p_participant_id
      and p.event_id = p_event_id
      and p.is_eligible
      and not exists (
        select 1 from public.game_winners w
        where w.event_id = p_event_id and w.participant_id = p.id
      )
    for update of p skip locked;
  if v_participant_id is null then
    raise exception using errcode = 'P0001', message = 'SELECTED_PARTICIPANT_NOT_ELIGIBLE';
  end if;

  insert into public.game_draws (request_id, event_id, round_id, participant_id, created_by)
    values (p_request_id, p_event_id, p_round_id, v_participant_id, auth.uid())
    returning * into v_draw;
  update public.prize_rounds set status = 'in_progress' where id = p_round_id and event_id = p_event_id;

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

revoke all on function public.reserve_game_draw_for_participant(uuid, uuid, uuid, uuid) from public, anon, authenticated;

drop function public.reserve_game_draw_for_session(uuid, uuid);

create function public.reserve_game_draw_for_session(
  p_event_id uuid,
  p_request_id uuid,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
  v_existing_request uuid;
  v_existing_participant uuid;
  v_result jsonb;
  v_draw_id uuid;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;
  if p_event_id is null or p_request_id is null or p_participant_id is null then
    raise exception using errcode = '22023', message = 'EVENT_REQUEST_AND_PARTICIPANT_REQUIRED';
  end if;

  select * into v_session from public.game_sessions where event_id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'GAME_SESSION_NOT_FOUND';
  end if;

  if v_session.current_draw_id is not null then
    select request_id, participant_id into v_existing_request, v_existing_participant
      from public.game_draws where id = v_session.current_draw_id and event_id = p_event_id;
    if v_existing_request is distinct from p_request_id or v_existing_participant is distinct from p_participant_id then
      raise exception using errcode = '55P03', message = 'DRAW_ALREADY_IN_PROGRESS';
    end if;
    if v_session.status not in ('capturing', 'paused') then
      raise exception using errcode = 'P0001', message = 'SESSION_NOT_CAPTURING';
    end if;
    return public.reserve_game_draw_for_participant(p_event_id, v_session.current_round_id, p_request_id, p_participant_id);
  end if;

  if v_session.status <> 'running' or v_session.current_round_id is null then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_RUNNING';
  end if;
  v_result := public.reserve_game_draw_for_participant(p_event_id, v_session.current_round_id, p_request_id, p_participant_id);
  v_draw_id := (v_result ->> 'draw_id')::uuid;
  update public.game_sessions
    set current_draw_id = v_draw_id, status = 'capturing', controller_id = auth.uid()
    where id = v_session.id;
  return v_result;
end;
$function$;

revoke all on function public.reserve_game_draw_for_session(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_game_draw_for_session(uuid, uuid, uuid) to authenticated;
