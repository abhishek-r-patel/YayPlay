export const GAME_NAME = 'yUno'
export const TARGET_SCORE = 500
export const MATCH_FORMATS = ['classic-500', 'quick-game', 'full-podium'] as const
export type MatchFormat = (typeof MATCH_FORMATS)[number]
export const COLORS = ['red', 'blue', 'green', 'yellow'] as const
export type Color = (typeof COLORS)[number]
export type CardKind = 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4'
export type Card = { id: string; color: Color | null; kind: CardKind; value?: number }

export type Player = {
  id: string
  name: string
  color: string
  avatarId?: string
  connected: boolean
  dq?: boolean
}
export type Phase =
  | 'opening'
  | 'turn'
  | 'draw-choice'
  | 'challenge'
  | 'round-ended'
  | 'finished'

export type LastCardOpportunity = {
  playerId: string
  sinceVersion: number
}

export type ChallengeState = {
  actorId: string
  targetId: string
  chosenColor: Color
  deadline: number
  actorHandAtPlay: Card[]
  legal: boolean
}

export type DrawnChoice = {
  playerId: string
  card: Card
}

export type ChallengeReveal = {
  challengedPlayerId: string
  cards: Card[]
  legal: boolean
  outcome: 'guilty' | 'not-guilty'
}

export type GameState = {
  gameId: string
  version: number
  round: number
  dealer: number
  matchFormat: MatchFormat
  finishedOrder: string[]
  players: Player[]
  eligiblePlayerIds: string[]
  scores: Record<string, number>
  dqPlayerIds: string[]
  hands: Record<string, Card[]>
  drawPile: Card[]
  discard: Card[]
  activeColor: Color
  direction: 1 | -1
  current: number
  phase: Phase
  pendingEffect: Card | null
  drawnChoice: DrawnChoice | null
  challenge: ChallengeState | null
  challengeReveal: Record<string, ChallengeReveal> | null
  lastCard: LastCardOpportunity | null
  roundWinnerId: string | null
  roundPoints: number
  winnerId: string | null
  walkover: boolean
  turnDurationMs: number | null
  turnRemainingMs: number | null
  turnDeadline: number | null
  disconnectDeadline: number | null
  disconnectRemainingMs: number | null
}

export type PublicGame = Omit<
  GameState,
  'hands' | 'drawPile' | 'discard' | 'pendingEffect' | 'drawnChoice' | 'lastCard' |
  'challenge' | 'challengeReveal' | 'turnRemainingMs' | 'disconnectRemainingMs'
> & {
  counts: Record<string, number>
  topCard: Card
  drawCount: number
  challengePlayerId: string | null
  challengeDeadline: number | null
  drawnCardPlayable: boolean
  lastCardPlayerId: string | null
}

export type GameAction =
  | { type: 'play'; cardId: string; color?: Color }
  | { type: 'choose-color'; color: Color }
  | { type: 'draw' }
  | { type: 'play-drawn'; color?: Color }
  | { type: 'keep-drawn' }
  | { type: 'call' }
  | { type: 'catch' }
  | { type: 'accept-draw-four' }
  | { type: 'challenge-draw-four' }
  | { type: 'dismiss-challenge' }
  | { type: 'leave-match' }
