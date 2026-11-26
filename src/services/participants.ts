import { supabase } from '../lib/supabase'

export type Participant = {
  id: string
  event_id: string
  employee_code: string | null
  full_name: string
  department: string | null
  company: string | null
  is_eligible: boolean
  created_at: string
  updated_at: string
}

export type ParticipantInput = Pick<Participant, 'full_name' | 'department' | 'company'>

function requireSupabase() {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.')
  return supabase
}

export async function listParticipants(eventId: string): Promise<Participant[]> {
  const client = requireSupabase()
  const pageSize = 1000
  const participants: Participant[] = []

  for (let start = 0; ; start += pageSize) {
    const { data, error } = await client
      .from('participants')
      .select('id, event_id, employee_code, full_name, department, company, is_eligible, created_at, updated_at')
      .eq('event_id', eventId)
      .order('full_name', { ascending: true })
      .range(start, start + pageSize - 1)

    if (error) throw error
    const page = (data ?? []) as Participant[]
    participants.push(...page)
    if (page.length < pageSize) return participants
  }
}

export async function addParticipants(eventId: string, rows: ParticipantInput[]): Promise<void> {
  if (rows.length === 0) return
  const client = requireSupabase()
  const { error } = await client.from('participants').insert(rows.map((row) => ({ ...row, event_id: eventId })))
  if (error) throw error
}

export async function clearEventParticipants(eventId: string): Promise<number> {
  const { data, error } = await requireSupabase().rpc('clear_event_participants', { p_event_id: eventId })
  if (error) {
    if (error.message.includes('EVENT_GAME_HISTORY_MUST_BE_RESET')) {
      throw new Error('Sự kiện đã có lượt quay hoặc kết quả. Hãy đưa sự kiện về Bản nháp để reset game trước khi xóa danh sách.')
    }
    throw error
  }
  return Number(data ?? 0)
}

export async function setParticipantEligibility(id: string, eventId: string, isEligible: boolean): Promise<void> {
  const client = requireSupabase()
  const { error } = await client
    .from('participants')
    .update({ is_eligible: isEligible })
    .eq('id', id)
    .eq('event_id', eventId)

  if (error) throw error
}
