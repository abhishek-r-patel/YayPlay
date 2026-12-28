import { getSupabase, isLegacyRoomFallback } from './supabase'
import { normalizeCode } from './roomCode'
import type { JoinResult } from './clientRoom'
import { DEFAULT_AVATAR_ID } from './avatars'

const DISPLAY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function joinDisplay(roomCode: string, playerId: string): Promise<JoinResult> {
  if (normalizeCode(roomCode) !== roomCode || roomCode.length !== 6 || !DISPLAY_ID.test(playerId)) {
    throw new Error('Enter a valid room code before connecting the dashboard.')
  }
  let contractVersion: 2 | 4 = 4
  let { data, error } = await getSupabase().rpc('yay_join_display_v4', { p_code: roomCode })
  if (error && isLegacyRoomFallback(new Error(error.message))) {
    contractVersion = 2
    ;({ data, error } = await getSupabase().rpc('yay_join_display', { p_code: roomCode }))
  }
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null ||
      !('id' in data) || typeof data.id !== 'string' || !DISPLAY_ID.test(data.id) ||
      !('code' in data) || data.code !== roomCode ||
      !('contractVersion' in data) || data.contractVersion !== contractVersion ||
      !('playerId' in data) || data.playerId !== playerId ||
      !('displayOnly' in data) || data.displayOnly !== true ||
      !('name' in data) || data.name !== 'Shared display' ||
      !('color' in data) || data.color !== '#00A492' ||
      (contractVersion === 4 && (!('avatarId' in data) || data.avatarId !== DEFAULT_AVATAR_ID))) {
    throw new Error('The server returned invalid display details.')
  }
  return {
    room: { id: data.id, code: roomCode, contractVersion },
    participant: { playerId, name: data.name, color: data.color, avatarId: DEFAULT_AVATAR_ID, roomCode },
    role: 'spectator',
    requestedRole: 'spectator',
  }
}
