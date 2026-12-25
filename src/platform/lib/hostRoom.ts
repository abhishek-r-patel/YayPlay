import { createRoomCode } from './roomCode'
import { getSupabase } from './supabase'
import type { Member, Role, RoomInfo } from '../types/room'

type ReservationResponse = {
  data: unknown
  error: { code: string; message: string } | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function reserveRoomCode(
  reserve: (code: string) => Promise<ReservationResponse>,
  nextCode: () => string = createRoomCode,
): Promise<RoomInfo> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = nextCode()
    const { data, error } = await reserve(code)
    if (error?.code === '23505') continue
    if (error) throw new Error(error.message)
    if (typeof data !== 'object' || data === null || !('id' in data) || !('code' in data) ||
        typeof data.id !== 'string' || !UUID.test(data.id) || data.code !== code) {
      throw new Error('The server returned an invalid room.')
    }
    return { id: data.id, code }
  }
  throw new Error('Could not reserve a room after ten attempts. Please try again.')
}

export async function createHostRoom(): Promise<RoomInfo> {
  const client = getSupabase()
  return reserveRoomCode(async (code) => client.rpc('yay_create_room', { p_code: code }))
}

function isRole(value: unknown): value is Role {
  return value === 'player' || value === 'spectator'
}

export function parseMembers(value: unknown): Member[] {
  if (!Array.isArray(value) || value.length > 30) throw new Error('The server returned an invalid member list.')
  const seen = new Set<string>()
  return value.map((entry: unknown): Member => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry) ||
        !('id' in entry) || typeof entry.id !== 'string' || !UUID.test(entry.id) || seen.has(entry.id) ||
        !('name' in entry) || typeof entry.name !== 'string' || entry.name.trim() !== entry.name ||
        [...entry.name].length < 1 || [...entry.name].length > 24 ||
        !('color' in entry) || typeof entry.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(entry.color) ||
        !('role' in entry) || !isRole(entry.role) ||
        !('requestedRole' in entry) || !isRole(entry.requestedRole) ||
        !('connected' in entry) || typeof entry.connected !== 'boolean') {
      throw new Error('The server returned an invalid member list.')
    }
    seen.add(entry.id)
    return {
      id: entry.id, name: entry.name, color: entry.color,
      role: entry.role, requestedRole: entry.requestedRole, connected: entry.connected,
    }
  })
}

export async function fetchMembers(roomId: string): Promise<Member[]> {
  const { data, error } = await getSupabase().rpc('yay_members', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  return parseMembers(data)
}

export async function heartbeat(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_heartbeat', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}

export async function setPresence(roomId: string, playerId: string, connected: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('yay_set_presence', {
    p_room_id: roomId, p_player_id: playerId, p_connected: connected,
  })
  if (error) throw new Error(error.message)
}

export async function startRoomGame(roomId: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('yay_start_game', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  if (typeof data !== 'string' || !UUID.test(data)) throw new Error('The server returned an invalid game.')
  return data
}

export async function returnToLobby(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_return_lobby', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}

export async function closeRoom(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_close_room', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}
