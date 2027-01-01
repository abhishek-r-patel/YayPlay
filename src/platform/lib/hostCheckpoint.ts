import { getSupabase } from './supabase'
import type { GameSettings } from '../../games/registry'
import type { RoomInfo } from '../types/room'
import { forgetDeviceValue, readDeviceValue, saveDeviceValue } from './deviceStorage'

const HOST_ROOM_KEY = 'yayplay.hostRoom'

export interface HostCheckpointPayload {
  schemaVersion: 1
  gameId: string
  round: number
  phase: string
  turnRemainingMs: number | null
  challengeRemainingMs: number | null
  snapshot: Record<string, unknown>
  /** Set for every game except yUno. */
  gameKey?: string
  savedAt?: number
  /** Room user id to match participant id, needed to record the result after a resume. */
  participants?: Array<[string, string]>
  /** How the match was started, so it can be played again after a refresh. */
  start?: { gameId: string; settings: GameSettings; publish: boolean }
}

/** Moves every saved timestamp forward by the time the host was gone, so timers resume where they stopped. */
export function shiftTimestamps<T>(value: T, deltaMs: number): T {
  // Only epoch-millisecond timestamps are this large in game state.
  if (typeof value === 'number') return (value > 1e12 ? value + deltaMs : value) as T
  if (Array.isArray(value)) return value.map((entry) => shiftTimestamps(entry, deltaMs)) as T
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, shiftTimestamps(entry, deltaMs)]),
  ) as T
}

export type LoadedCheckpoint =
  | { status: 'expired' }
  | { status: 'none'; roomCode: string; locked: boolean }
  | {
      status: 'found'
      roomId: string
      roomCode: string
      locked: boolean
      hostGeneration: number
      version: number
      payload: HostCheckpointPayload
      updatedAt: number
    }

export function saveHostRoomHint(room: RoomInfo): void {
  saveDeviceValue(HOST_ROOM_KEY, JSON.stringify({ id: room.id, code: room.code }))
}

export function readHostRoomHint(): { id: string; code: string } | null {
  try {
    const raw = readDeviceValue(HOST_ROOM_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed === 'object' && parsed !== null &&
        'id' in parsed && typeof parsed.id === 'string' &&
        'code' in parsed && typeof parsed.code === 'string' &&
        parsed.code.length === 6) {
      return { id: parsed.id, code: parsed.code }
    }
    console.warn('YayPlay discarded an invalid saved host room.')
    clearHostRoomHint()
    return null
  } catch {
    console.warn('YayPlay could not read the saved host room.')
    clearHostRoomHint()
    return null
  }
}

export function clearHostRoomHint(): void {
  forgetDeviceValue(HOST_ROOM_KEY)
}

export function remainingMsFromDeadline(deadline: number | null | undefined, now = Date.now()): number | null {
  if (typeof deadline !== 'number' || !Number.isFinite(deadline)) return null
  return Math.max(0, Math.round(deadline - now))
}

export function rebuildDeadline(remainingMs: number | null | undefined, now = Date.now()): number | null {
  if (typeof remainingMs !== 'number' || !Number.isFinite(remainingMs) || remainingMs < 0) return null
  return now + Math.round(remainingMs)
}

export function isValidCheckpointPayload(value: unknown): value is HostCheckpointPayload {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return record.schemaVersion === 1 &&
    typeof record.gameId === 'string' &&
    record.gameId.length > 0 &&
    typeof record.round === 'number' &&
    Number.isInteger(record.round) &&
    record.round >= 1 &&
    typeof record.phase === 'string' &&
    (record.turnRemainingMs === null || (typeof record.turnRemainingMs === 'number' && Number.isFinite(record.turnRemainingMs) && record.turnRemainingMs >= 0)) &&
    (record.challengeRemainingMs === null || (typeof record.challengeRemainingMs === 'number' && Number.isFinite(record.challengeRemainingMs) && record.challengeRemainingMs >= 0)) &&
    typeof record.snapshot === 'object' &&
    record.snapshot !== null &&
    !Array.isArray(record.snapshot)
}

export async function saveHostCheckpoint(
  roomId: string,
  hostGeneration: number,
  version: number,
  payload: HostCheckpointPayload,
): Promise<{ hostGeneration: number; version: number }> {
  const { data, error } = await getSupabase().rpc('yay_save_checkpoint_v6', {
    p_room_id: roomId,
    p_host_generation: hostGeneration,
    p_version: version,
    p_payload: payload,
  })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null || !('saved' in data) || data.saved !== true ||
      !('hostGeneration' in data) || typeof data.hostGeneration !== 'number' ||
      !('version' in data) || typeof data.version !== 'number') {
    throw new Error('The server returned an invalid checkpoint confirmation.')
  }
  return { hostGeneration: data.hostGeneration, version: data.version }
}

export async function loadHostCheckpoint(roomId: string): Promise<LoadedCheckpoint> {
  const { data, error } = await getSupabase().rpc('yay_load_checkpoint_v6', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null || !('status' in data)) {
    throw new Error('The server returned an invalid checkpoint response.')
  }
  if (data.status === 'expired') return { status: 'expired' }
  const locked = 'locked' in data && data.locked === true
  if (data.status === 'none' && 'roomCode' in data && typeof data.roomCode === 'string') {
    return { status: 'none', roomCode: data.roomCode, locked }
  }
  if (data.status === 'found' &&
      'roomId' in data && typeof data.roomId === 'string' &&
      'roomCode' in data && typeof data.roomCode === 'string' &&
      'hostGeneration' in data && typeof data.hostGeneration === 'number' &&
      'version' in data && typeof data.version === 'number' &&
      'updatedAt' in data && typeof data.updatedAt === 'number' &&
      'payload' in data && isValidCheckpointPayload(data.payload)) {
    return {
      status: 'found',
      roomId: data.roomId,
      roomCode: data.roomCode,
      locked,
      hostGeneration: data.hostGeneration,
      version: data.version,
      payload: data.payload,
      updatedAt: data.updatedAt,
    }
  }
  throw new Error('The saved match checkpoint is invalid or incompatible.')
}

export async function claimHostGeneration(roomId: string): Promise<number> {
  const { data, error } = await getSupabase().rpc('yay_claim_host_generation_v6', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null ||
      !('hostGeneration' in data) || typeof data.hostGeneration !== 'number' ||
      !Number.isInteger(data.hostGeneration) || data.hostGeneration < 1) {
    throw new Error('The server returned an invalid host generation.')
  }
  return data.hostGeneration
}

export async function clearHostCheckpoint(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_clear_checkpoint_v6', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}
