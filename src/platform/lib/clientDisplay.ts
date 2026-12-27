import { getSupabase } from './supabase'
import { normalizeCode } from './roomCode'
import type { JoinResult } from './clientRoom'

const DISPLAY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function joinDisplay(roomCode: string, playerId: string): Promise<JoinResult> {
  if (normalizeCode(roomCode) !== roomCode || roomCode.length !== 6 || !DISPLAY_ID.test(playerId)) {
    throw new Error('Enter a valid room code before connecting the dashboard.')
  }
  const { data, error } = await getSupabase().rpc('yay_join_display', { p_code: roomCode })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null ||
      !('id' in data) || typeof data.id !== 'string' || !DISPLAY_ID.test(data.id) ||
      !('code' in data) || data.code !== roomCode ||
      !('playerId' in data) || data.playerId !== playerId ||
      !('displayOnly' in data) || data.displayOnly !== true ||
      !('name' in data) || data.name !== 'Shared display' ||
      !('color' in data) || data.color !== '#00A492') {
    throw new Error('The server returned invalid display details.')
  }
  return {
    room: { id: data.id, code: roomCode, contractVersion: 2 },
    participant: { playerId, name: data.name, color: data.color, roomCode },
    role: 'spectator',
    requestedRole: 'spectator',
  }
}
