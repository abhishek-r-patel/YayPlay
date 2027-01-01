import { getSupabase, isLegacyRoomFallback } from './supabase'
import { normalizeCode } from './roomCode'
import type { Role, RoomInfo } from '../types/room'
import type { AvatarId } from './avatars'
import { DEFAULT_AVATAR_ID, isAvatarId } from './avatars'
import { forgetDeviceValue, readDeviceValue, saveDeviceValue } from './deviceStorage'

export type Participant = {
  playerId: string
  name: string
  color: string
  avatarId: AvatarId
  roomCode: string
  recoveryCode?: string | null
  contractVersion?: 2 | 4
}
export type JoinResult = { room: RoomInfo; participant: Participant; role: Role; requestedRole: Role }

const SESSION_KEY = 'yayplay.participant'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLOR = /^#[0-9a-f]{6}$/i
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function codelessReturnEnabled(): boolean {
  return import.meta.env.VITE_CODELESS_RETURN_ENABLED !== 'false'
}

function isRole(value: unknown): value is Role {
  return value === 'player' || value === 'spectator'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readParticipant(): Participant | null {
  const raw = readDeviceValue(SESSION_KEY)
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
      ('avatarId' in value && !isAvatarId(value.avatarId)) ||
      typeof value.roomCode !== 'string' || value.roomCode.length !== 6 || normalizeCode(value.roomCode) !== value.roomCode) {
    throw new Error('Your saved session is invalid. Please rejoin as a new participant.')
  }
  if (!codelessReturnEnabled() && value.recoveryCode !== undefined && value.recoveryCode !== null &&
      (typeof value.recoveryCode !== 'string' || value.recoveryCode.length !== 8 ||
        [...value.recoveryCode].some((char) => !RECOVERY_ALPHABET.includes(char)))) {
    throw new Error('Your saved recovery details are invalid. Please keep playing in this tab or recover manually.')
  }
  const participant: Participant = {
    playerId: value.playerId, name: value.name, color: value.color,
    avatarId: 'avatarId' in value && isAvatarId(value.avatarId) ? value.avatarId : DEFAULT_AVATAR_ID,
    roomCode: value.roomCode,
    ...(!codelessReturnEnabled() && { recoveryCode: typeof value.recoveryCode === 'string' ? value.recoveryCode : null }),
    contractVersion: value.contractVersion === 4 ? 4 : 2,
  }
  if (codelessReturnEnabled() && 'recoveryCode' in value) saveParticipant(participant)
  return participant
}

export function forgetParticipant(): void {
  forgetDeviceValue(SESSION_KEY)
}

export function saveParticipant(participant: Participant): void {
  if (codelessReturnEnabled()) {
    const { recoveryCode: _code, ...withoutCode } = participant
    saveDeviceValue(SESSION_KEY, JSON.stringify(withoutCode))
  } else saveDeviceValue(SESSION_KEY, JSON.stringify(participant))
}

export function parseJoinResult(data: unknown, input: {
  roomCode: string; playerId: string; avatarId: AvatarId;
  contractVersion?: 2 | 4; recoveryCode?: string; codeless?: boolean
}): JoinResult {
  if (!isRecord(data) || typeof data.id !== 'string' || !UUID.test(data.id) ||
      data.code !== input.roomCode || data.playerId !== input.playerId ||
      (data.contractVersion !== 2 && data.contractVersion !== 4) ||
      (input.contractVersion !== undefined && data.contractVersion !== input.contractVersion) ||
      typeof data.name !== 'string' || data.name.trim() !== data.name ||
      [...data.name].length < 1 || [...data.name].length > 24 ||
      typeof data.color !== 'string' || !COLOR.test(data.color) ||
      (data.contractVersion === 4 && !isAvatarId(data.avatarId)) ||
      !isRole(data.role) || !isRole(data.requestedRole) ||
      (!input.codeless && data.recoveryCode !== input.recoveryCode)) {
    throw new Error('The server returned invalid room details.')
  }
  const participant: Participant = {
    playerId: input.playerId, name: data.name, color: data.color,
    avatarId: data.contractVersion === 4 && isAvatarId(data.avatarId) ? data.avatarId : input.avatarId,
    roomCode: input.roomCode, contractVersion: data.contractVersion,
    ...(!input.codeless && { recoveryCode: input.recoveryCode }),
  }
  return {
    room: { id: data.id, code: input.roomCode, contractVersion: data.contractVersion },
    participant, role: data.role, requestedRole: data.requestedRole,
  }
}

export async function joinRoom(input: {
  roomCode: string
  name: string
  color: string
  avatarId: AvatarId
  role: Role
  playerId: string
  recoveryCode?: string | null
  contractVersion?: 2 | 4
}): Promise<JoinResult> {
  let contractVersion = input.contractVersion ?? 4
  if (contractVersion !== 2 && contractVersion !== 4) throw new Error('This room uses an unsupported contract.')
  const name = input.name.trim()
  if (normalizeCode(input.roomCode) !== input.roomCode || input.roomCode.length !== 6 ||
      [...name].length < 1 || [...name].length > 24 || !COLOR.test(input.color) ||
      !isAvatarId(input.avatarId) ||
      !isRole(input.role) || !UUID.test(input.playerId)) {
    throw new Error('Enter a valid code, name and avatar color.')
  }
  if (codelessReturnEnabled()) {
    const { data, error } = await getSupabase().rpc('yay_join_room_v23', {
      p_code: input.roomCode, p_name: name, p_color: input.color,
      p_role: input.role, p_avatar_id: input.avatarId,
    })
    if (error) throw new Error(error.code === 'PGRST202'
      ? 'This room is not ready for the new return feature. Ask the host to update the room service.'
      : error.message)
    const result = parseJoinResult(data, { ...input, codeless: true, contractVersion: undefined, recoveryCode: undefined })
    saveParticipant(result.participant)
    return result
  }
  const recoveryCode = input.recoveryCode ?? createRecoveryCode()
  let { data, error } = await getSupabase().rpc(
    contractVersion === 4 ? 'yay_join_room_v4' : 'yay_join_room_v3',
    contractVersion === 4
      ? {
          p_code: input.roomCode, p_name: name, p_color: input.color, p_role: input.role,
          p_recovery_code: recoveryCode, p_avatar_id: input.avatarId,
        }
      : {
          p_code: input.roomCode, p_name: name, p_color: input.color, p_role: input.role,
          p_recovery_code: recoveryCode,
        },
  )
  if (error && contractVersion === 4 && isLegacyRoomFallback(new Error(error.message))) {
    contractVersion = 2
    ;({ data, error } = await getSupabase().rpc('yay_join_room_v3', {
      p_code: input.roomCode, p_name: name, p_color: input.color, p_role: input.role,
      p_recovery_code: recoveryCode,
    }))
  }
  if (error) throw new Error(error.message)
  const result = parseJoinResult(data, { ...input, contractVersion, recoveryCode })
  saveParticipant(result.participant)
  return result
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
    throw new Error('Enter a valid room code and eight-character place code.')
  }
  const newRecoveryCode = createRecoveryCode()
  let { data, error } = await getSupabase().rpc('yay_recover_player_v4', {
    p_code: input.roomCode, p_recovery_code: recoveryCode, p_new_recovery_code: newRecoveryCode,
  })
  if (error && isLegacyRoomFallback(new Error(error.message))) {
    ;({ data, error } = await getSupabase().rpc('yay_recover_player_v3', {
      p_code: input.roomCode, p_recovery_code: recoveryCode,
      p_new_recovery_code: newRecoveryCode,
    }))
  }
  if (error) throw new Error(error.message)
  if (isRecord(data) && data.ok === false) {
    throw new Error(typeof data.reason === 'string' ? data.reason : 'The recovery request failed.')
  }
  if (!isRecord(data) || typeof data.id !== 'string' || !UUID.test(data.id) ||
      data.code !== input.roomCode || (data.contractVersion !== 2 && data.contractVersion !== 4) ||
      data.playerId !== input.playerId ||
      typeof data.name !== 'string' || data.name.trim() !== data.name ||
      [...data.name].length < 1 || [...data.name].length > 24 ||
      typeof data.color !== 'string' || !COLOR.test(data.color) ||
      (data.contractVersion === 4 && !isAvatarId(data.avatarId)) ||
      !isRole(data.role) || !isRole(data.requestedRole) ||
      data.recoveryCode !== newRecoveryCode) {
    throw new Error('The server returned invalid recovered seat details.')
  }
  const participant: Participant = {
    playerId: input.playerId, name: data.name, color: data.color,
    avatarId: data.contractVersion === 4 && isAvatarId(data.avatarId) ? data.avatarId : DEFAULT_AVATAR_ID,
    roomCode: input.roomCode,
    recoveryCode: newRecoveryCode, contractVersion: data.contractVersion,
  }
  saveParticipant(participant)
  return {
    room: { id: data.id, code: input.roomCode, contractVersion: data.contractVersion },
    participant, role: data.role, requestedRole: data.requestedRole,
  }
}

/** Frees the seat. Nothing else does, because a dropped player keeps their place. */
export async function leaveRoom(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_leave_room_v22', { p_room_id: roomId })
  // Before the v22 migration there is no such call, and the seat times out by itself.
  if (error && error.code !== 'PGRST202') throw new Error(error.message)
}

/** The server refused the seat for a reason that trying again cannot fix. */
export function isFinalJoinError(error: unknown): boolean {
  return error instanceof Error &&
    /room not found|removed from this room|locked by the host|disqualified|spectator room is full|place moved to another phone/i.test(error.message)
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

export async function updateMemberAppearance(
  roomId: string,
  color: string,
  avatarId: AvatarId,
): Promise<{ color: string; avatarId: AvatarId }> {
  if (!UUID.test(roomId) || !COLOR.test(color) || !isAvatarId(avatarId)) {
    throw new Error('Choose a valid color and avatar.')
  }
  const { data, error } = await getSupabase().rpc('yay_update_appearance_v12', {
    p_room_id: roomId,
    p_color: color,
    p_avatar_id: avatarId,
  })
  if (error) throw new Error(error.message)
  if (isRecord(data) && data.ok === false) {
    throw new Error(typeof data.reason === 'string' ? data.reason : 'Could not update appearance.')
  }
  return { color, avatarId }
}
