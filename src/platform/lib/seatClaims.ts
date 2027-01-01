import { isAvatarId } from './avatars'
import type { AvatarId } from './avatars'
import { parseJoinResult } from './clientRoom'
import type { JoinResult } from './clientRoom'
import { normalizeCode } from './roomCode'
import { getSupabase } from './supabase'
import type { RoomInfo } from '../types/room'

export type AwaySeat = { playerId: string; name: string; color: string; avatarId: AvatarId }
type ClaimDetails = AwaySeat & { id: string; roomCode: string; expiresAt: number; reason?: string }
export type SeatClaim = ClaimDetails & (
  | { status: 'approved'; result: JoinResult }
  | { status: 'pending' | 'refused' | 'cancelled' | 'expired' }
)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLOR = /^#[0-9a-f]{6}$/i

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validCode(value: unknown): value is string {
  return typeof value === 'string' && value.length === 6 && normalizeCode(value) === value
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

function awaySeat(value: unknown): AwaySeat {
  if (!record(value) || !validId(value.playerId) || typeof value.name !== 'string' ||
      value.name.trim() !== value.name || [...value.name].length < 1 || [...value.name].length > 24 ||
      typeof value.color !== 'string' || !COLOR.test(value.color) || !isAvatarId(value.avatarId)) {
    throw new Error('The server returned invalid saved player details.')
  }
  return { playerId: value.playerId, name: value.name, color: value.color, avatarId: value.avatarId }
}

export function parseSeatClaim(value: unknown, expectedUserId?: string): SeatClaim {
  const seat = awaySeat(value)
  if (!record(value) || !validId(value.id) || !validCode(value.roomCode) ||
      typeof value.expiresAt !== 'number' || !Number.isFinite(value.expiresAt) || value.expiresAt <= 0 ||
      (value.reason !== undefined && value.reason !== null && typeof value.reason !== 'string')) {
    throw new Error('The server returned invalid return-request details.')
  }
  const details: ClaimDetails = {
    ...seat, id: value.id, roomCode: value.roomCode, expiresAt: value.expiresAt,
    ...(typeof value.reason === 'string' && { reason: value.reason }),
  }
  if (value.status === 'approved') {
    if (!record(value.result) || !record(value.result.room) || !record(value.result.participant)) {
      throw new Error('The server returned invalid return approval.')
    }
    const { room, participant } = value.result
    if (!validId(participant.playerId) || participant.roomCode !== value.roomCode ||
        participant.contractVersion !== room.contractVersion ||
        (expectedUserId !== undefined && participant.playerId !== expectedUserId)) {
      throw new Error('The server returned approval for another player.')
    }
    const result = parseJoinResult({
      ...participant, id: room.id, code: room.code, contractVersion: room.contractVersion,
      role: value.result.role, requestedRole: value.result.requestedRole,
    }, { roomCode: value.roomCode, playerId: participant.playerId, avatarId: seat.avatarId, codeless: true })
    return { ...details, status: 'approved', result }
  }
  if (value.status === 'pending' || value.status === 'refused' ||
      value.status === 'cancelled' || value.status === 'expired') {
    return { ...details, status: value.status }
  }
  throw new Error('The server returned invalid return-request status.')
}

async function rpc(name: string, args: Record<string, string | boolean>): Promise<unknown> {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw new Error(error.code === 'PGRST202'
    ? 'Returning on another phone is not available yet. Ask the host to update the room service.'
    : error.message)
  return data
}

export async function listAwaySeats(roomCode: string): Promise<{ room: RoomInfo; seats: AwaySeat[] }> {
  if (!validCode(roomCode)) throw new Error('Enter the six-character room code.')
  const value = await rpc('yay_away_seats_v23', { p_code: roomCode })
  if (!record(value) || !record(value.room) || !validId(value.room.id) ||
      value.room.code !== roomCode || (value.room.contractVersion !== 2 && value.room.contractVersion !== 4) ||
      !Array.isArray(value.seats)) throw new Error('The server returned invalid saved players.')
  const seats = value.seats.map(awaySeat)
  if (new Set(seats.map((seat) => seat.playerId)).size !== seats.length) {
    throw new Error('The server returned duplicate saved players.')
  }
  return { room: { id: value.room.id, code: roomCode, contractVersion: value.room.contractVersion }, seats }
}

export async function requestSeat(roomCode: string, playerId: string): Promise<SeatClaim> {
  if (!validCode(roomCode) || !validId(playerId)) throw new Error('Choose a valid saved player.')
  const claim = parseSeatClaim(await rpc('yay_request_seat_v23', { p_code: roomCode, p_player_id: playerId }))
  if (claim.roomCode !== roomCode || claim.playerId !== playerId) {
    throw new Error('The server returned another return request.')
  }
  return claim
}

export async function checkSeatClaim(claimId: string, userId: string): Promise<SeatClaim> {
  if (!validId(claimId) || !validId(userId)) throw new Error('Invalid return request.')
  const claim = parseSeatClaim(await rpc('yay_check_seat_claim_v23', { p_claim_id: claimId }), userId)
  if (claim.id !== claimId) throw new Error('The server returned another return request.')
  return claim
}

export async function cancelSeatClaim(claimId: string, userId: string): Promise<SeatClaim> {
  if (!validId(claimId) || !validId(userId)) throw new Error('Invalid return request.')
  const claim = parseSeatClaim(await rpc('yay_cancel_seat_claim_v23', { p_claim_id: claimId }), userId)
  if (claim.id !== claimId) throw new Error('The server returned another return request.')
  return claim
}

export async function listSeatRequests(roomId: string): Promise<SeatClaim[]> {
  if (!validId(roomId)) throw new Error('Invalid room.')
  const value = await rpc('yay_seat_requests_v23', { p_room_id: roomId })
  if (!Array.isArray(value)) throw new Error('The server returned invalid return requests.')
  const claims = value.map((entry) => parseSeatClaim(entry))
  if (claims.some((claim) => claim.status !== 'pending') ||
      new Set(claims.map((claim) => claim.id)).size !== claims.length) {
    throw new Error('The server returned invalid waiting requests.')
  }
  return claims
}

export async function answerSeatClaim(roomId: string, claimId: string, allow: boolean): Promise<SeatClaim> {
  if (!validId(roomId) || !validId(claimId) || typeof allow !== 'boolean') throw new Error('Invalid return answer.')
  const claim = parseSeatClaim(await rpc('yay_answer_seat_claim_v23', {
    p_room_id: roomId, p_claim_id: claimId, p_allow: allow,
  }))
  if (claim.id !== claimId) throw new Error('The server returned another return request.')
  return claim
}
