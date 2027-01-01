import type { GenericPrivateState, GenericPublicState } from '../../games/adapter'
import type { GameAction, PublicGame } from '../../games/yuno/types'
import type { PrivateHand } from '../types/room'
import { parseSeatClaim } from './seatClaims'
import type { SeatClaim } from './seatClaims'

export type HostPlaySnapshot = {
  roomCode: string
  connected: boolean
  localPlayerId: string | null
  localPending: boolean
  lastError: string | null
  game: PublicGame | null
  localHand: PrivateHand | null
  genericGame: GenericPublicState | null
  genericLocalPrivate: GenericPrivateState | null
}

export type HostPlayMessage =
  | { type: 'hello' }
  | { type: 'heartbeat'; roomCode: string; ts: number }
  | { type: 'closed'; roomCode: string }
  | { type: 'error'; roomCode: string; message: string }
  | { type: 'state'; snapshot: HostPlaySnapshot }
  | { type: 'action-yuno'; action: GameAction }
  | { type: 'action-generic'; payload: unknown }
  | { type: 'seat-requests'; roomCode: string; claims: SeatClaim[]; busy: boolean; notice: string | null }
  | { type: 'seat-answer'; roomCode: string; claimId: string; allow: boolean }

export type HostPlayViewState = {
  snapshot: HostPlaySnapshot | null
  error: string | null
  closed: boolean
  lastSeen: number
  seatRequests: SeatClaim[]
  seatRequestBusy: boolean
  seatRequestNotice: string | null
}

export const HOST_PLAY_HEARTBEAT_MS = 2000
export const HOST_PLAY_STALE_MS = 6500

export function initialHostPlayState(): HostPlayViewState {
  return {
    snapshot: null, error: null, closed: false, lastSeen: 0,
    seatRequests: [], seatRequestBusy: false, seatRequestNotice: null,
  }
}

export function isConnectionWarning(message: string): boolean {
  return /room connection|interrupted|reconnecting|could not send the room update|failed to fetch/i.test(message)
}

export function applyHostPlayMessage(
  state: HostPlayViewState,
  msg: HostPlayMessage,
  roomCode: string,
  now: number,
): { state: HostPlayViewState; requestSnapshot: boolean } {
  const code = roomCode.toUpperCase()
  if (msg.type === 'seat-requests' && typeof msg.roomCode === 'string' && msg.roomCode.toUpperCase() === code) {
    try {
      if (!Array.isArray(msg.claims) || typeof msg.busy !== 'boolean' ||
          (msg.notice !== null && typeof msg.notice !== 'string')) throw new Error('Invalid return message.')
      const claims = msg.claims.map((claim) => parseSeatClaim(claim))
      if (claims.some((claim) => claim.roomCode !== code || claim.status !== 'pending') ||
          new Set(claims.map((claim) => claim.id)).size !== claims.length) throw new Error('Invalid waiting requests.')
      return {
        state: { ...state, seatRequests: claims, seatRequestBusy: msg.busy, seatRequestNotice: msg.notice, lastSeen: now },
        requestSnapshot: false,
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return { state: { ...state, error: 'An invalid player return message was rejected.' }, requestSnapshot: false }
    }
  }
  if (msg.type === 'state' && msg.snapshot.roomCode.toUpperCase() === code) {
    let error = state.error
    if (msg.snapshot.lastError) {
      error = msg.snapshot.lastError
    } else if (msg.snapshot.connected && error && isConnectionWarning(error)) {
      error = null
    }
    return {
      state: { ...state, snapshot: msg.snapshot, error, closed: false, lastSeen: now },
      requestSnapshot: false,
    }
  }
  if (msg.type === 'heartbeat' && msg.roomCode.toUpperCase() === code) {
    return {
      state: { ...state, closed: false, lastSeen: now },
      requestSnapshot: state.snapshot === null,
    }
  }
  if (msg.type === 'error' && msg.roomCode.toUpperCase() === code) {
    return {
      state: { ...state, error: msg.message, lastSeen: now },
      requestSnapshot: false,
    }
  }
  if (msg.type === 'closed' && msg.roomCode.toUpperCase() === code) {
    return {
      state: { ...initialHostPlayState(), closed: true, lastSeen: state.lastSeen },
      requestSnapshot: false,
    }
  }
  return { state, requestSnapshot: false }
}

export function applyHostPlayStale(state: HostPlayViewState, now: number): HostPlayViewState {
  if (state.lastSeen > 0 && now - state.lastSeen > HOST_PLAY_STALE_MS) {
    return { ...state, snapshot: null, closed: true, seatRequests: [], seatRequestBusy: false, seatRequestNotice: null }
  }
  return state
}

// The key keeps the channel private to the player tab opened from the host page;
// another same-browser tab that only knows the room code receives nothing.
export function hostPlayChannelName(roomCode: string, key: string): string {
  return `yayplay-host-play:${roomCode.toUpperCase()}:${key}`
}

export function openHostPlayChannel(roomCode: string, key: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel(hostPlayChannelName(roomCode, key))
}

export function hostPlayKey(roomCode: string): string {
  const storageKey = `yayplay.hostPlayKey.${roomCode.toUpperCase()}`
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (saved) return saved
    const key = crypto.randomUUID()
    sessionStorage.setItem(storageKey, key)
    return key
  } catch {
    return crypto.randomUUID()
  }
}

export function hostPlayPath(roomCode: string, key: string): string {
  return `/host/play/${roomCode}#k=${key}`
}

export function readHostPlayKey(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, '')).get('k') || null
}
