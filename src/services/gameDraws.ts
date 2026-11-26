import { supabase } from '../lib/supabase'

export type GameDrawStatus = 'reserved' | 'committed'

export type ReservedGameDraw = {
  draw_id: string
  request_id: string
  event_id: string
  round_id: string
  participant_id: string
  participant_name: string
  department: string | null
  company: string | null
  draw_status: GameDrawStatus
  reserved_at: string
  committed_at: string | null
}

export type ConfirmedWinner = {
  winner_id: string
  draw_id: string
  event_id: string
  round_id: string
  participant_id: string
  participant_name: string
  department: string | null
  company: string | null
  prize_name: string
  winner_count: number
  round_winner_total: number
  round_status: 'in_progress' | 'completed'
  won_at: string
}

export type GameSessionStatus = 'ready' | 'running' | 'paused' | 'capturing' | 'round_completed' | 'completed' | 'no_eligible_participants'

export type GameSession = {
  id: string
  event_id: string
  current_round_id: string | null
  current_draw_id: string | null
  status: GameSessionStatus
  controller_id: string | null
  started_at: string | null
  paused_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  available_participants?: number
  required_participants?: number
}

export type SessionConfirmation = {
  session: GameSession
  winner: ConfirmedWinner
}

function requireSupabase() {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.')
  return supabase
}

export async function getGameSession(eventId: string): Promise<GameSession | null> {
  const { data, error } = await requireSupabase()
    .from('game_sessions')
    .select('id, event_id, current_round_id, current_draw_id, status, controller_id, started_at, paused_at, completed_at, created_at, updated_at')
    .eq('event_id', eventId)
    .maybeSingle()
  if (error) throw error
  return data as GameSession | null
}

export async function startGameSession(eventId: string, roundId: string): Promise<GameSession> {
  const { data, error } = await requireSupabase().rpc('start_game_session', {
    p_event_id: eventId,
    p_round_id: roundId,
  })
  if (error) throw error
  return data as GameSession
}

export async function pauseGameSession(eventId: string): Promise<GameSession> {
  const { data, error } = await requireSupabase().rpc('pause_game_session', { p_event_id: eventId })
  if (error) throw error
  return data as GameSession
}

export async function resumeGameSession(eventId: string): Promise<GameSession> {
  const { data, error } = await requireSupabase().rpc('resume_game_session', { p_event_id: eventId })
  if (error) throw error
  return data as GameSession
}

/** Reusing the same request ID returns the same reservation after a timeout. */
export async function reserveGameDraw(eventId: string, requestId: string, participantId: string): Promise<ReservedGameDraw> {
  const { data, error } = await requireSupabase().rpc('reserve_game_draw_for_session', {
    p_event_id: eventId,
    p_request_id: requestId,
    p_participant_id: participantId,
  })
  if (error) throw error
  return data as ReservedGameDraw
}

export async function confirmGameDrawForSession(eventId: string, drawId: string): Promise<SessionConfirmation> {
  const { data, error } = await requireSupabase().rpc('confirm_game_draw_for_session', {
    p_event_id: eventId,
    p_draw_id: drawId,
  })
  if (error) throw error
  return data as SessionConfirmation
}

export async function getReservedGameDraw(eventId: string): Promise<ReservedGameDraw | null> {
  const { data, error } = await requireSupabase()
    .from('game_draws')
    .select('id, request_id, event_id, round_id, participant_id, draw_status, reserved_at, committed_at')
    .eq('event_id', eventId)
    .eq('draw_status', 'reserved')
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const { data: participant, error: participantError } = await requireSupabase()
    .from('participants')
    .select('full_name, department, company')
    .eq('event_id', eventId)
    .eq('id', data.participant_id)
    .single()

  if (participantError) throw participantError
  return {
    draw_id: data.id,
    request_id: data.request_id,
    event_id: data.event_id,
    round_id: data.round_id,
    participant_id: data.participant_id,
    participant_name: participant.full_name,
    department: participant.department,
    company: participant.company,
    draw_status: data.draw_status as GameDrawStatus,
    reserved_at: data.reserved_at,
    committed_at: data.committed_at,
  }
}
