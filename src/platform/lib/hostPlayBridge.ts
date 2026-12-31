import type { GenericPrivateState, GenericPublicState } from '../../games/adapter'
import type { GameAction, PublicGame } from '../../games/yuno/types'
import type { PrivateHand } from '../types/room'

export type HostPlaySnapshot = {
  roomCode: string
  connected: boolean
  localPlayerId: string | null
  localPending: boolean
  game: PublicGame | null
  localHand: PrivateHand | null
  genericGame: GenericPublicState | null
  genericLocalPrivate: GenericPrivateState | null
}

export type HostPlayMessage =
  | { type: 'hello' }
  | { type: 'state'; snapshot: HostPlaySnapshot }
  | { type: 'action-yuno'; action: GameAction }
  | { type: 'action-generic'; payload: unknown }

export function hostPlayChannelName(roomCode: string): string {
  return `yayplay-host-play:${roomCode.toUpperCase()}`
}

export function openHostPlayChannel(roomCode: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel(hostPlayChannelName(roomCode))
}
