import { supabase } from '../lib/supabase'

export type GameWinnerSummary = {
  participant_id: string
  round_id: string
  won_at: string
}

export async function listGameWinnerSummaries(eventId: string): Promise<GameWinnerSummary[]> {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.')
  const { data, error } = await supabase
    .from('game_winners')
    .select('participant_id, round_id, won_at')
    .eq('event_id', eventId)
    .order('won_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as GameWinnerSummary[]
}
