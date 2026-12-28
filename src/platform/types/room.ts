import type { Card, ChallengeReveal, GameAction, PublicGame } from '../../games/yuno/types'
import type { AvatarId } from '../lib/avatars'

export type Role = 'player' | 'spectator'
export type Member = {
  id: string
  name: string
  color: string
  avatarId: AvatarId
  role: Role
  requestedRole: Role
  connected: boolean
  displayOnly?: boolean
  recoveredFrom?: string
  recoveryLineage?: string[]
  disqualified?: boolean
}
export type RoomInfo = {
  id: string
  code: string
  contractVersion?: 1 | 2 | 4
  hostUserId?: string
  hostPlayerId?: string
}
export type RoomSnapshot = {
  room: RoomInfo
  members: Member[]
  game: PublicGame | null
  revision: number
}
export type PrivateHand = {
  gameId: string
  version: number
  cards: Card[]
  playableCardIds: string[]
  drawnCardId: string | null
  challengeReveal: ChallengeReveal | null
}
export type ActionMessage = { actionId: string; gameId: string; expectedVersion: number; action: GameAction }
export type RoomStanding = { id: string; name: string; color: string; avatarId: AvatarId; wins: number }
export type MatchStart = {
  gameId: string
  roster: Array<{ userId: string; participantId: string }>
}
