import type { Card, GameAction, PublicGame } from '../../games/color-clash/types'

export type Role = 'player' | 'spectator'
export type Member = {
  id: string
  name: string
  color: string
  role: Role
  requestedRole: Role
  connected: boolean
}
export type RoomInfo = { id: string; code: string }
export type RoomSnapshot = {
  room: RoomInfo
  members: Member[]
  game: PublicGame | null
  revision: number
}
export type PrivateHand = { gameId: string; version: number; cards: Card[]; playableCardIds: string[] }
export type ActionMessage = { actionId: string; gameId: string; expectedVersion: number; action: GameAction }
