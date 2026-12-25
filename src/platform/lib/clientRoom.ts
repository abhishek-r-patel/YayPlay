import { getSupabase } from './supabase'
import { normalizeCode } from './roomCode'
import type { Role, RoomInfo } from '../types/room'

export type Participant = { playerId: string; name: string; color: string; roomCode: string }
export type JoinResult = { room: RoomInfo; participant: Participant; role: Role; requestedRole: Role }

const SESSION_KEY = 'yayplay.participant'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLOR = /^#[0-9a-f]{6}$/i

function isRole(value: unknown): value is Role {
  return value === 'player' || value === 'spectator'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readParticipant(): Participant | null {
  const raw = sessionStorage.getItem(SESSION_KEY)
  if (raw === null) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error('Your saved session is invalid. Please rejoin as a new participant.')
  }
  if (!isRecord(value) || typeof value.playerId !== 'string' || !UUID.test(value.playerId) ||
      typeof value.name !== 'string' || value.name.trim() !== value.name ||
      [...value.name].length < 1 || [...value.name].length > 24 ||
      typeof value.color !== 'string' || !COLOR.test(value.color) ||
      typeof value.roomCode !== 'string' || value.roomCode.length !== 6 || normalizeCode(value.roomCode) !== value.roomCode) {
    throw new Error('Your saved session is invalid. Please rejoin as a new participant.')
  }
  return { playerId: value.playerId, name: value.name, color: value.color, roomCode: value.roomCode }
}

export function forgetParticipant(): void {
  sessionStorage.removeItem(SESSION_KEY)
}

export async function joinRoom(input: {
  roomCode: string
  name: string
  color: string
  role: Role
  playerId: string
}): Promise<JoinResult> {
  const name = input.name.trim()
  if (normalizeCode(input.roomCode) !== input.roomCode || input.roomCode.length !== 6 ||
      [...name].length < 1 || [...name].length > 24 || !COLOR.test(input.color) ||
      !isRole(input.role) || !UUID.test(input.playerId)) {
    throw new Error('Enter a valid code, name and avatar color.')
  }
  const { data, error } = await getSupabase().rpc('yay_join_room', {
    p_code: input.roomCode, p_name: name, p_color: input.color, p_role: input.role,
  })
  if (error) throw new Error(error.message)
  if (!isRecord(data) || typeof data.id !== 'string' || !UUID.test(data.id) ||
      data.code !== input.roomCode || data.playerId !== input.playerId ||
      typeof data.name !== 'string' || data.name.trim() !== data.name ||
      [...data.name].length < 1 || [...data.name].length > 24 ||
      typeof data.color !== 'string' || !COLOR.test(data.color) ||
      !isRole(data.role) || !isRole(data.requestedRole)) {
    throw new Error('The server returned invalid room details.')
  }
  const participant = { playerId: input.playerId, name: data.name, color: data.color, roomCode: input.roomCode }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(participant))
  return { room: { id: data.id, code: input.roomCode }, participant, role: data.role, requestedRole: data.requestedRole }
}

export async function requestSeat(roomId: string, requested: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('yay_request_seat', { p_room_id: roomId, p_requested: requested })
  if (error) throw new Error(error.message)
}

export async function roomAvailable(roomId: string): Promise<boolean> {
  const { data, error } = await getSupabase().rpc('yay_room_available', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  if (typeof data !== 'boolean') throw new Error('The server returned an invalid room status.')
  return data
}
