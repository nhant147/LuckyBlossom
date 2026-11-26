import { supabase } from '../lib/supabase'

export type PrizeRoundStatus = 'pending' | 'in_progress' | 'completed'

export type PrizeRound = {
  id: string
  event_id: string
  round_number: number
  prize_name: string
  winner_count: number
  status: PrizeRoundStatus
  completed_at: string | null
  created_at: string
  updated_at: string
}

function requireSupabase() {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.')
  return supabase
}

export async function listPrizeRounds(eventId: string): Promise<PrizeRound[]> {
  const { data, error } = await requireSupabase()
    .from('prize_rounds')
    .select('id, event_id, round_number, prize_name, winner_count, status, completed_at, created_at, updated_at')
    .eq('event_id', eventId)
    .order('round_number', { ascending: true })

  if (error) throw error
  return (data ?? []) as PrizeRound[]
}

export async function createPrizeRound(eventId: string, prizeName: string, winnerCount: number, roundNumber: number) {
  const { data, error } = await requireSupabase()
    .from('prize_rounds')
    .insert({ event_id: eventId, prize_name: prizeName, winner_count: winnerCount, round_number: roundNumber })
    .select('id, event_id, round_number, prize_name, winner_count, status, completed_at, created_at, updated_at')
    .single()

  if (error) throw error
  return data as PrizeRound
}

export async function updatePrizeRound(id: string, prizeName: string, winnerCount: number) {
  const { data, error } = await requireSupabase()
    .from('prize_rounds')
    .update({ prize_name: prizeName, winner_count: winnerCount })
    .eq('id', id)
    .select('id, event_id, round_number, prize_name, winner_count, status, completed_at, created_at, updated_at')
    .single()

  if (error) throw error
  return data as PrizeRound
}

export async function reorderPrizeRounds(eventId: string, orderedIds: string[]) {
  const { error } = await requireSupabase().rpc('reorder_prize_rounds', {
    p_event_id: eventId,
    p_round_ids: orderedIds,
  })
  if (error) throw error
}
