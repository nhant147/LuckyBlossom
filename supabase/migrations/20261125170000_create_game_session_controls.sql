-- Persistent START/PAUSE state and safe recovery of an unresolved draw.

alter table public.game_draws
  add constraint game_draws_event_id_id_key unique (event_id, id);

create table public.game_sessions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  event_id uuid not null unique references public.events (id),
  current_round_id uuid,
  current_draw_id uuid,
  status text not null default 'ready'
    check (status in ('ready', 'running', 'paused', 'capturing', 'round_completed', 'completed', 'no_eligible_participants')),
  controller_id uuid references auth.users (id) on delete set null,
  started_at timestamptz,
  paused_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint game_sessions_event_round_fk
    foreign key (event_id, current_round_id)
    references public.prize_rounds (event_id, id),
  constraint game_sessions_event_draw_fk
    foreign key (event_id, current_draw_id)
    references public.game_draws (event_id, id)
);

create trigger set_lucky_blossom_game_session_updated_at
  before update on public.game_sessions
  for each row execute function public.set_lucky_blossom_event_updated_at();

alter table public.game_sessions enable row level security;
revoke all on public.game_sessions from anon, authenticated;
grant select on public.game_sessions to authenticated;

create policy "Lucky Blossom admins can read game sessions"
  on public.game_sessions
  for select
  to authenticated
  using (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce(((select auth.jwt()) -> 'app_metadata' -> 'roles') ? 'admin', false)
  );

create function public.start_game_session(p_event_id uuid, p_round_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
  v_round public.prize_rounds%rowtype;
  v_draw public.game_draws%rowtype;
  v_event_status text;
  v_winner_total integer;
  v_available integer;
  v_remaining integer;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;
  if p_event_id is null then
    raise exception using errcode = '22023', message = 'EVENT_ID_REQUIRED';
  end if;

  insert into public.game_sessions (event_id) values (p_event_id)
    on conflict (event_id) do nothing;
  select * into v_session from public.game_sessions where event_id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'GAME_SESSION_NOT_FOUND';
  end if;

  select status into v_event_status from public.events where id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;
  if v_event_status = 'completed' then
    raise exception using errcode = 'P0001', message = 'EVENT_ALREADY_COMPLETED';
  end if;

  -- Reconcile a reservation made before the session page loaded; never start a new draw over it.
  select * into v_draw from public.game_draws
    where event_id = p_event_id and draw_status = 'reserved'
    for update;
  if found then
    update public.game_sessions
      set current_round_id = v_draw.round_id,
          current_draw_id = v_draw.id,
          status = 'paused',
          controller_id = auth.uid(),
          paused_at = pg_catalog.now()
      where id = v_session.id
      returning * into v_session;
    return pg_catalog.to_jsonb(v_session);
  end if;

  if v_session.current_draw_id is not null then
    raise exception using errcode = 'P0001', message = 'CURRENT_DRAW_REQUIRES_RECOVERY';
  end if;
  if v_session.status in ('running', 'capturing', 'paused', 'completed') then
    raise exception using errcode = 'P0001', message = 'SESSION_CANNOT_START_FROM_CURRENT_STATE';
  end if;
  if p_round_id is null then
    raise exception using errcode = '22023', message = 'ROUND_ID_REQUIRED';
  end if;

  select * into v_round from public.prize_rounds
    where id = p_round_id and event_id = p_event_id
    for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'ROUND_NOT_FOUND';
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

  select pg_catalog.count(*)::integer into v_winner_total
    from public.game_winners
    where event_id = p_event_id and round_id = p_round_id;
  v_remaining := v_round.winner_count - v_winner_total;
  select pg_catalog.count(*)::integer into v_available
    from public.participants p
    where p.event_id = p_event_id and p.is_eligible
      and not exists (
        select 1 from public.game_winners w
        where w.event_id = p_event_id and w.participant_id = p.id
      );

  if v_available < v_remaining then
    update public.game_sessions
      set current_round_id = p_round_id,
          current_draw_id = null,
          status = 'no_eligible_participants',
          controller_id = auth.uid(),
          paused_at = null
      where id = v_session.id
      returning * into v_session;
    return pg_catalog.to_jsonb(v_session) || pg_catalog.jsonb_build_object(
      'available_participants', v_available,
      'required_participants', v_remaining
    );
  end if;

  update public.events set status = 'active' where id = p_event_id and status = 'draft';
  update public.game_sessions
    set current_round_id = p_round_id,
        current_draw_id = null,
        status = 'running',
        controller_id = auth.uid(),
        started_at = coalesce(started_at, pg_catalog.now()),
        paused_at = null,
        completed_at = null
    where id = v_session.id
    returning * into v_session;
  return pg_catalog.to_jsonb(v_session);
end;
$function$;

create function public.pause_game_session(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;
  select * into v_session from public.game_sessions where event_id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'GAME_SESSION_NOT_FOUND';
  end if;
  if v_session.status in ('running', 'capturing') then
    update public.game_sessions
      set status = 'paused', paused_at = pg_catalog.now(), controller_id = auth.uid()
      where id = v_session.id
      returning * into v_session;
  end if;
  return pg_catalog.to_jsonb(v_session);
end;
$function$;

create function public.resume_game_session(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
  v_draw_status text;
  v_round_status text;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;
  select * into v_session from public.game_sessions where event_id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'GAME_SESSION_NOT_FOUND';
  end if;
  if v_session.status <> 'paused' then
    return pg_catalog.to_jsonb(v_session);
  end if;
  if v_session.current_draw_id is not null then
    select draw_status into v_draw_status from public.game_draws
      where id = v_session.current_draw_id and event_id = p_event_id;
    if v_draw_status is distinct from 'reserved' then
      raise exception using errcode = 'P0001', message = 'CURRENT_DRAW_REQUIRES_RECONCILIATION';
    end if;
  end if;
  if v_session.current_round_id is not null then
    select status into v_round_status from public.prize_rounds
      where id = v_session.current_round_id and event_id = p_event_id;
    if v_round_status is distinct from 'completed' then
      update public.game_sessions
        set status = case when current_draw_id is null then 'running' else 'capturing' end,
            paused_at = null,
            controller_id = auth.uid()
        where id = v_session.id
        returning * into v_session;
    else
      raise exception using errcode = 'P0001', message = 'ROUND_ALREADY_COMPLETED';
    end if;
  end if;
  return pg_catalog.to_jsonb(v_session);
end;
$function$;

create function public.reserve_game_draw_for_session(p_event_id uuid, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
  v_existing_request uuid;
  v_result jsonb;
  v_draw_id uuid;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;
  select * into v_session from public.game_sessions where event_id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'GAME_SESSION_NOT_FOUND';
  end if;

  if v_session.current_draw_id is not null then
    select request_id into v_existing_request from public.game_draws
      where id = v_session.current_draw_id and event_id = p_event_id;
    if v_existing_request is distinct from p_request_id then
      raise exception using errcode = '55P03', message = 'DRAW_ALREADY_IN_PROGRESS';
    end if;
    if v_session.status not in ('capturing', 'paused') then
      raise exception using errcode = 'P0001', message = 'SESSION_NOT_CAPTURING';
    end if;
    return public.reserve_game_draw(p_event_id, v_session.current_round_id, p_request_id);
  end if;

  if v_session.status <> 'running' or v_session.current_round_id is null then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_RUNNING';
  end if;
  v_result := public.reserve_game_draw(p_event_id, v_session.current_round_id, p_request_id);
  v_draw_id := (v_result ->> 'draw_id')::uuid;
  update public.game_sessions
    set current_draw_id = v_draw_id, status = 'capturing', controller_id = auth.uid()
    where id = v_session.id;
  return v_result;
end;
$function$;

create function public.confirm_game_draw_for_session(p_event_id uuid, p_draw_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
  v_result jsonb;
  v_round_status text;
  v_remaining_rounds integer;
begin
  if not (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false)
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;
  select * into v_session from public.game_sessions where event_id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'GAME_SESSION_NOT_FOUND';
  end if;

  if not exists (select 1 from public.game_draws where id = p_draw_id and event_id = p_event_id) then
    raise exception using errcode = 'P0002', message = 'DRAW_NOT_FOUND_FOR_EVENT';
  end if;

  if v_session.current_draw_id = p_draw_id and v_session.status <> 'capturing' then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_CAPTURING';
  end if;
  if v_session.current_draw_id is distinct from p_draw_id then
    -- A retry after a successful commit is safe; a different reserved draw is not.
    if exists (select 1 from public.game_draws where id = p_draw_id and event_id = p_event_id and draw_status = 'reserved') then
      raise exception using errcode = 'P0001', message = 'DRAW_NOT_CURRENT_FOR_SESSION';
    end if;
    v_result := public.confirm_game_draw(p_draw_id);
    return pg_catalog.jsonb_build_object('session', pg_catalog.to_jsonb(v_session), 'winner', v_result);
  end if;

  v_result := public.confirm_game_draw(p_draw_id);
  v_round_status := v_result ->> 'round_status';
  if v_round_status = 'completed' then
    select pg_catalog.count(*)::integer into v_remaining_rounds
      from public.prize_rounds where event_id = p_event_id and status <> 'completed';
    if v_remaining_rounds = 0 then
      update public.events set status = 'completed' where id = p_event_id;
      update public.game_sessions
        set current_draw_id = null, status = 'completed', completed_at = pg_catalog.now()
        where id = v_session.id;
    else
      update public.game_sessions
        set current_draw_id = null, status = 'round_completed'
        where id = v_session.id;
    end if;
  else
    update public.game_sessions
      set current_draw_id = null, status = 'running'
      where id = v_session.id;
  end if;
  return pg_catalog.jsonb_build_object('session', (
    select pg_catalog.to_jsonb(current_session)
    from public.game_sessions current_session where id = v_session.id
  ), 'winner', v_result);
end;
$function$;

-- Writes now go through session-aware RPCs, which preserve the recovery state.
revoke all on function public.reserve_game_draw(uuid, uuid, uuid) from authenticated;
revoke all on function public.confirm_game_draw(uuid) from authenticated;
revoke all on function public.start_game_session(uuid, uuid) from public, anon, authenticated;
revoke all on function public.pause_game_session(uuid) from public, anon, authenticated;
revoke all on function public.resume_game_session(uuid) from public, anon, authenticated;
revoke all on function public.reserve_game_draw_for_session(uuid, uuid) from public, anon, authenticated;
revoke all on function public.confirm_game_draw_for_session(uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_game_session(uuid, uuid) to authenticated;
grant execute on function public.pause_game_session(uuid) to authenticated;
grant execute on function public.resume_game_session(uuid) to authenticated;
grant execute on function public.reserve_game_draw_for_session(uuid, uuid) to authenticated;
grant execute on function public.confirm_game_draw_for_session(uuid, uuid) to authenticated;
