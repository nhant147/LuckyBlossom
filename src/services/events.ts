import { supabase } from '../lib/supabase'
import { GAME_BROADCAST_CHANNEL } from '../lib/constants'

export type EventStatus = 'draft' | 'active' | 'completed'

export type GameEvent = {
  id: string
  name: string
  organization_name: string | null
  event_at: string | null
  description: string | null
  status: EventStatus
  created_by: string | null
  created_at: string
  updated_at: string
}

export type EventInput = {
  name: string
  organization_name: string | null
  event_at: string | null
  description: string | null
  status: EventStatus
}

function requireSupabase() {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.')
  return supabase
}

export async function listEvents(): Promise<GameEvent[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('events')
    .select('id, name, organization_name, event_at, description, status, created_by, created_at, updated_at')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as GameEvent[]
}

export async function createEvent(input: EventInput, userId: string): Promise<GameEvent> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('events')
    .insert({ ...input, created_by: userId })
    .select('id, name, organization_name, event_at, description, status, created_by, created_at, updated_at')
    .single()

  if (error) throw error
  return data as GameEvent
}

export async function updateEvent(id: string, input: EventInput): Promise<GameEvent> {
  const client = requireSupabase()
  const { data: existing, error: existingError } = await client
    .from('events')
    .select('status')
    .eq('id', id)
    .single()
  if (existingError) throw existingError

  if (input.status === 'draft' && existing.status !== 'draft') {
    const { data, error } = await client.rpc('update_event_and_reset_game', {
      p_event_id: id,
      p_name: input.name,
      p_organization_name: input.organization_name,
      p_event_at: input.event_at,
      p_description: input.description,
      p_status: input.status,
    })
    if (error) throw error
    const result = data as { event: GameEvent; game_reset: boolean }
    if (result.game_reset && typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
      channel.postMessage({ type: 'game-reset', eventId: id })
      channel.close()
    }
    return result.event
  }

  const { data, error } = await client
    .from('events')
    .update(input)
    .eq('id', id)
    .select('id, name, organization_name, event_at, description, status, created_by, created_at, updated_at')
    .single()

  if (error) throw error
  return data as GameEvent
}
