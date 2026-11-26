-- Allow admins to clear one event's roster only before any game draw exists.
create function public.clear_event_participants(p_event_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session public.game_sessions%rowtype;
  v_deleted integer;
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

  -- Use the same lock order as the game-reset procedure.
  select * into v_session
    from public.game_sessions
    where event_id = p_event_id
    for update;
  if not found then
    v_session.id := null;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;

  if (v_session.id is not null and v_session.status <> 'ready')
    or exists (select 1 from public.game_draws where event_id = p_event_id) then
    raise exception using errcode = 'P0001', message = 'EVENT_GAME_HISTORY_MUST_BE_RESET';
  end if;

  delete from public.participants where event_id = p_event_id;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function public.clear_event_participants(uuid) from public, anon, authenticated;
grant execute on function public.clear_event_participants(uuid) to authenticated;
