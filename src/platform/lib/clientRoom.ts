import { getSupabase } from './supabase'
import { normalizeCode } from './roomCode'
import type { Role, RoomInfo } from '../types/room'

export type Participant = {
  playerId: string
  name: string
  color: string
  roomCode: string
  recoveryCode?: string | null
}
export type JoinResult = { room: RoomInfo; participant: Participant; role: Role; requestedRole: Role }

const SESSION_KEY = 'yayplay.participant'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLOR = /^#[0-9a-f]{6}$/i
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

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
  if (value.recoveryCode !== undefined && value.recoveryCode !== null &&
      (typeof value.recoveryCode !== 'string' || value.recoveryCode.length !== 8 ||
        [...value.recoveryCode].some((char) => !RECOVERY_ALPHABET.includes(char)))) {
    throw new Error('Your saved recovery details are invalid. Please keep playing in this tab or recover manually.')
  }
  return {
    playerId: value.playerId, name: value.name, color: value.color, roomCode: value.roomCode,
    recoveryCode: typeof value.recoveryCode === 'string' ? value.recoveryCode : null,
  }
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
  recoveryCode?: string | null
}): Promise<JoinResult> {
  const name = input.name.trim()
  if (normalizeCode(input.roomCode) !== input.roomCode || input.roomCode.length !== 6 ||
      [...name].length < 1 || [...name].length > 24 || !COLOR.test(input.color) ||
      !isRole(input.role) || !UUID.test(input.playerId)) {
    throw new Error('Enter a valid code, name and avatar color.')
  }
  const recoveryCode = input.recoveryCode ?? createRecoveryCode()
  const { data, error } = await getSupabase().rpc('yay_join_room_v3', {
    p_code: input.roomCode, p_name: name, p_color: input.color, p_role: input.role,
    p_recovery_code: recoveryCode,
  })
  if (error) throw new Error(error.message)
  if (!isRecord(data) || typeof data.id !== 'string' || !UUID.test(data.id) ||
      data.code !== input.roomCode || data.playerId !== input.playerId ||
      data.contractVersion !== 2 ||
      typeof data.name !== 'string' || data.name.trim() !== data.name ||
      [...data.name].length < 1 || [...data.name].length > 24 ||
      typeof data.color !== 'string' || !COLOR.test(data.color) ||
      !isRole(data.role) || !isRole(data.requestedRole) ||
      data.recoveryCode !== recoveryCode) {
    throw new Error('The server returned invalid room details.')
  }
  const participant = {
    playerId: input.playerId, name: data.name, color: data.color, roomCode: input.roomCode,
    recoveryCode: data.recoveryCode,
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(participant))
  return { room: { id: data.id, code: input.roomCode, contractVersion: 2 }, participant, role: data.role, requestedRole: data.requestedRole }
}

export function createRecoveryCode(): string {
  let output = ''
  while (output.length < 8) {
    const bytes = crypto.getRandomValues(new Uint8Array(8 - output.length))
    for (const byte of bytes) {
      const maximum = 256 - (256 % RECOVERY_ALPHABET.length)
      if (byte >= maximum) continue
      output += RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length]
      if (output.length === 8) break
    }
  }
  return output
}

export async function recoverRoom(input: {
  roomCode: string
  recoveryCode: string
  playerId: string
}): Promise<JoinResult> {
  const recoveryCode = input.recoveryCode.trim().toUpperCase()
  if (normalizeCode(input.roomCode) !== input.roomCode || input.roomCode.length !== 6 ||
      recoveryCode.length !== 8 || [...recoveryCode].some((char) => !RECOVERY_ALPHABET.includes(char)) ||
      !UUID.test(input.playerId)) {
    throw new Error('Enter a valid room code and eight-character recovery code.')
  }
  const newRecoveryCode = createRecoveryCode()
  const { data, error } = await getSupabase().rpc('yay_recover_player_v3', {
    p_code: input.roomCode, p_recovery_code: recoveryCode, p_new_recovery_code: newRecoveryCode,
  })
  if (error) throw new Error(error.message)
  if (isRecord(data) && data.ok === false) {
    throw new Error(typeof data.reason === 'string' ? data.reason : 'The recovery request failed.')
  }
  if (!isRecord(data) || typeof data.id !== 'string' || !UUID.test(data.id) ||
      data.code !== input.roomCode || data.contractVersion !== 2 || data.playerId !== input.playerId ||
      typeof data.name !== 'string' || data.name.trim() !== data.name ||
      [...data.name].length < 1 || [...data.name].length > 24 ||
      typeof data.color !== 'string' || !COLOR.test(data.color) ||
      !isRole(data.role) || !isRole(data.requestedRole) ||
      data.recoveryCode !== newRecoveryCode) {
    throw new Error('The server returned invalid recovered seat details.')
  }
  const participant = {
    playerId: input.playerId, name: data.name, color: data.color, roomCode: input.roomCode,
    recoveryCode: newRecoveryCode,
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(participant))
  return {
    room: { id: data.id, code: input.roomCode, contractVersion: 2 },
    participant, role: data.role, requestedRole: data.requestedRole,
  }
}

export async function requestSeat(roomId: string, requested: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('yay_request_seat_v2', { p_room_id: roomId, p_requested: requested })
  if (error) throw new Error(error.message)
}

export async function roomAvailable(roomId: string): Promise<boolean> {
  const { data, error } = await getSupabase().rpc('yay_room_available_v2', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  if (typeof data !== 'boolean') throw new Error('The server returned an invalid room status.')
  return data
}
