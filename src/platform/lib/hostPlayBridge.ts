import type { GenericPrivateState, GenericPublicState } from '../../games/adapter'
import type { GameAction, PublicGame } from '../../games/yuno/types'
import type { PrivateHand } from '../types/room'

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

export const HOST_PLAY_HEARTBEAT_MS = 2000
export const HOST_PLAY_STALE_MS = 6500

export function hostPlayChannelName(roomCode: string): string {
  return `yayplay-host-play:${roomCode.toUpperCase()}`
}

export function openHostPlayChannel(roomCode: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel(hostPlayChannelName(roomCode))
}
