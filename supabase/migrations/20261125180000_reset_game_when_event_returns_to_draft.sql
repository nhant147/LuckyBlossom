-- Returning an event to draft atomically clears its draw results and resets every prize.
create function public.update_event_and_reset_game(
  p_event_id uuid,
  p_name text,
  p_organization_name text,
  p_event_at timestamptz,
  p_description text,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_previous_status text;
  v_event public.events%rowtype;
  v_session_id uuid;
  v_game_reset boolean := false;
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

  -- Keep the same lock order as game controls: session, then event.
  select id into v_session_id
    from public.game_sessions
    where event_id = p_event_id
    for update;

  select status into v_previous_status
    from public.events
    where id = p_event_id
    for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;

  update public.events
    set name = p_name,
        organization_name = p_organization_name,
        event_at = p_event_at,
        description = p_description,
        status = p_status
    where id = p_event_id
    returning * into v_event;

  if p_status = 'draft' and v_previous_status <> 'draft' then
    -- Clear the session's foreign keys before deleting its reserved/committed draws.
    if v_session_id is not null then
      update public.game_sessions
        set current_round_id = null,
            current_draw_id = null,
            status = 'ready',
            controller_id = null,
            started_at = null,
            paused_at = null,
            completed_at = null
        where id = v_session_id;
    end if;

    delete from public.game_winners where event_id = p_event_id;
    delete from public.game_draws where event_id = p_event_id;
    update public.prize_rounds
      set status = 'pending', completed_at = null
      where event_id = p_event_id;
    v_game_reset := true;
  end if;

  return pg_catalog.jsonb_build_object(
    'event', pg_catalog.to_jsonb(v_event),
    'game_reset', v_game_reset
  );
end;
$function$;

revoke all on function public.update_event_and_reset_game(uuid, text, text, timestamptz, text, text)
  from public, anon, authenticated;
grant execute on function public.update_event_and_reset_game(uuid, text, text, timestamptz, text, text)
  to authenticated;
