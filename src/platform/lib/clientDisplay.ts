import { getSupabase, isLegacyRoomFallback } from './supabase'
import { createRoomCode, normalizeCode } from './roomCode'
import type { JoinResult } from './clientRoom'
import { DEFAULT_AVATAR_ID } from './avatars'

export type DisplayPairingStatus =
  | { status: 'pending' }
  | { status: 'expired' }
  | { status: 'approved'; roomId: string; roomCode: string; contractVersion: 2 | 4 }

export async function createDisplayPairing(pairCode: string = createRoomCode()): Promise<{ pairCode: string; expiresAt: number }> {
  const normalized = normalizeCode(pairCode)
  if (normalized.length !== 6) throw new Error('Invalid pairing code.')
  const { data, error } = await getSupabase().rpc('yay_create_display_pairing_v5', { p_pair_code: normalized })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null ||
      !('pairCode' in data) || typeof data.pairCode !== 'string' ||
      !('expiresAt' in data) || typeof data.expiresAt !== 'number') {
    throw new Error('The server returned invalid pairing details.')
  }
  return { pairCode: data.pairCode, expiresAt: data.expiresAt }
}

export async function checkDisplayPairing(pairCode: string): Promise<DisplayPairingStatus> {
  const normalized = normalizeCode(pairCode)
  if (normalized.length !== 6) throw new Error('Invalid pairing code.')
  const { data, error } = await getSupabase().rpc('yay_check_display_pairing_v5', { p_pair_code: normalized })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null || !('status' in data)) {
    throw new Error('The server returned invalid pairing status.')
  }
  if (data.status === 'pending') return { status: 'pending' }
  if (data.status === 'expired') return { status: 'expired' }
  if (data.status === 'approved' && 'roomId' in data && typeof data.roomId === 'string' &&
      'roomCode' in data && typeof data.roomCode === 'string' &&
      'contractVersion' in data && (data.contractVersion === 2 || data.contractVersion === 4)) {
    return {
      status: 'approved',
      roomId: data.roomId,
      roomCode: data.roomCode,
      contractVersion: data.contractVersion,
    }
  }
  throw new Error('The server returned invalid pairing status.')
}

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
