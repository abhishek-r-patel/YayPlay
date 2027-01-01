import type { GameSettings } from './registry'

export type GamePlayer = {
  id: string
  name: string
  color: string
  avatarId: string
  connected: boolean
}

export type GamePlacement = {
  playerId: string
  placement: number
  disqualified: boolean
  points: number
}

export type GenericPublicState = {
  gameKey: string
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  winnerId: string | null
  walkover: boolean
  turnDeadline: number | null
  /** Time left on the deadline when this was sent, because a phone's own clock may be wrong. */
  remainingMs?: number
  /** True while everyone looks at a round's results and the next one is about to start. */
  nextRound?: boolean
  /** Points made in the round just finished, by player index. */
  roundPoints?: number[]
  /** Final places by player index, once finished; 0 means disqualified. */
  places?: number[]
  data: Record<string, unknown>
}

/** How long a round's results stay up before the next round starts by itself. */
export const NEXT_ROUND_MS = 8_000

export type GenericPrivateState = {
  gameKey: string
  gameId: string
  version: number
  data: Record<string, unknown>
}

export type GenericActionEnvelope = {
  type: 'GAME_ACTION'
  gameKey: string
  payload: unknown
}

export type DispatchOutcome<TState = unknown> = {
  state: TState
  status: 'accepted' | 'rejected'
  reason: string | null
}

export interface GameModule<TState = unknown> {
  readonly id: string
  readonly name: string
  readonly minPlayers: number
  readonly maxPlayers: number
  readonly hasPrivateState: boolean
  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): TState
  dispatch(state: TState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<TState>
  advanceClock(state: TState, now: number): { state: TState; changed: boolean }
  setConnection(state: TState, playerId: string, connected: boolean, now: number): TState
  rebindPlayer(state: TState, previousId: string, nextId: string): TState
  getVersion(state: TState): number
  getGameId(state: TState): string
  getPhase(state: TState): 'playing' | 'finished'
  getPlayers(state: TState): GamePlayer[]
  getWinnerId(state: TState): string | null
  isWalkover(state: TState): boolean
  getTurnDeadline(state: TState): number | null
  /** Present only for team games: whether the whole team won. */
  teamWon?(state: TState): boolean
  getPlacements(state: TState): GamePlacement[]
  /**
   * Moves the game on without a player who is away: skips them or makes a safe move.
   * Returns null when nothing is waiting on them.
   */
  skipAway?(state: TState, playerId: string, now: number): TState | null
  /** Actions only the host screen may send, such as reviewing answers. */
  hostAction?(state: TState, action: unknown, now: number): DispatchOutcome<TState>
  /** A smaller copy for the resume save, without anything too large to store. */
  compactForCheckpoint?(state: TState): TState
  /**
   * Marks frequent actions, such as drawing, that change public state only. The host then skips
   * the member refresh, the action result and the lobby, standings and private broadcasts.
   */
  isStreamAction?(payload: unknown): boolean
  publicSnapshot(state: TState): GenericPublicState
  privateSnapshot(state: TState, playerId: string): GenericPrivateState | null
  parsePublicState(raw: unknown): GenericPublicState
  parsePrivateState(raw: unknown): GenericPrivateState | null
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseTurnMs(settings: GameSettings): number | null {
  const raw = settings.turnSeconds
  if (raw === undefined || raw === 'off') return null
  const num = Number(raw)
  if (num === 30 || num === 60 || num === 90) return num * 1000
  return null
}

/** Ends the away player's turn the same way a run-out timer would. */
export function expireTurn<T extends { phase: string; players: GamePlayer[]; current: number; turnDeadline: number | null }>(
  advanceClock: (state: T, now: number) => { state: T; changed: boolean },
  state: T,
  playerId: string,
  now: number,
): T | null {
  if (state.phase !== 'playing' || state.players[state.current]?.id !== playerId) return null
  return advanceClock({ ...state, turnDeadline: now }, now).state
}

export function parseBestOf(settings: GameSettings): 1 | 3 | 5 {
  const raw = settings.bestOf
  if (raw === '3' || raw === 3) return 3
  if (raw === '5' || raw === 5) return 5
  return 1
}

export function isGenericPublicState(value: unknown): value is GenericPublicState {
  return isRecord(value) && typeof value.gameKey === 'string' && value.gameKey.length > 0 &&
    typeof value.gameId === 'string' && value.gameId.length > 0 &&
    typeof value.version === 'number' && Number.isSafeInteger(value.version) && value.version >= 0 &&
    (value.phase === 'playing' || value.phase === 'finished') &&
    Array.isArray(value.players) &&
    value.players.every((p) => isRecord(p) && typeof p.id === 'string' && typeof p.name === 'string') &&
    (value.winnerId === null || typeof value.winnerId === 'string') &&
    typeof value.walkover === 'boolean' &&
    (value.turnDeadline === null || typeof value.turnDeadline === 'number') &&
    isRecord(value.data)
}

export function isGenericPrivateState(value: unknown): value is GenericPrivateState {
  return isRecord(value) && typeof value.gameKey === 'string' && value.gameKey.length > 0 &&
    typeof value.gameId === 'string' && value.gameId.length > 0 &&
    typeof value.version === 'number' && Number.isSafeInteger(value.version) && value.version >= 0 &&
    isRecord(value.data)
}

export function isGenericActionEnvelope(value: unknown): value is GenericActionEnvelope {
  return isRecord(value) && value.type === 'GAME_ACTION' &&
    typeof value.gameKey === 'string' && 'payload' in value
}
