export const COLORS = ['red', 'blue', 'green', 'yellow'] as const
export type Color = (typeof COLORS)[number]
export type CardKind = 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4'
export type Card = { id: string; color: Color | null; kind: CardKind; value?: number }

export type Player = { id: string; name: string; color: string; connected: boolean }
export type Phase = 'turn' | 'call' | 'finished'
export type GameState = {
  gameId: string
  version: number
  players: Player[]
  hands: Record<string, Card[]>
  drawPile: Card[]
  discard: Card[]
  activeColor: Color
  direction: 1 | -1
  current: number
  phase: Phase
  callPlayerId: string | null
  callDeadline: number | null
  pendingEffect: Card | null
  winnerId: string | null
  turnDurationMs: number | null
  turnRemainingMs: number | null
  turnDeadline: number | null
  disconnectDeadline: number | null
  disconnectRemainingMs: number | null
}
export type PublicGame = Omit<GameState, 'hands' | 'drawPile' | 'discard' | 'pendingEffect' | 'turnRemainingMs' | 'disconnectRemainingMs'> & {
  counts: Record<string, number>
  topCard: Card
  drawCount: number
}
export type GameAction =
  | { type: 'play'; cardId: string; color?: Color }
  | { type: 'draw' }
  | { type: 'call' }
