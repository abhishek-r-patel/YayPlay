import {
  expireTurn, isRecord, parseBestOf, parseTurnMs,
} from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type Mark = 'X' | 'O'
export type Cell = Mark | null

export const ROUND_PAUSE_MS = 4000

export type NoughtsState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  bestOf: 1 | 3 | 5
  turnDurationMs: number | null
  turnDeadline: number | null
  roundPauseUntil: number | null
  round: number
  wins: Record<string, number>
  board: Cell[]
  current: number
  winningLine: number[] | null
  lastRoundWinnerId: string | 'draw' | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

export function checkLine(board: Cell[]): { mark: Mark; line: number[] } | null {
  for (const line of WIN_LINES) {
    const a = line[0]!
    const b = line[1]!
    const c = line[2]!
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { mark: board[a]!, line }
    }
  }
  return null
}

export const noughtsModule: GameModule<NoughtsState> = {
  id: 'noughts-and-crosses',
  name: 'Noughts and Crosses',
  minPlayers: 2,
  maxPlayers: 2,
  hasPrivateState: false,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): NoughtsState {
    if (players.length !== 2) throw new Error('Noughts and Crosses requires exactly 2 players.')
    const bestOf = parseBestOf(settings)
    const turnDurationMs = parseTurnMs(settings)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      bestOf,
      turnDurationMs,
      turnDeadline: turnDurationMs ? now + turnDurationMs : null,
      roundPauseUntil: null,
      round: 1,
      wins: { [players[0]!.id]: 0, [players[1]!.id]: 0 },
      board: Array<Cell>(9).fill(null),
      current: 0,
      winningLine: null,
      lastRoundWinnerId: null,
      winnerId: null,
      walkover: false,
      notice: null,
    }
  },

  dispatch(state: NoughtsState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<NoughtsState> {
    if (state.phase !== 'playing') {
      return { state, status: 'rejected', reason: 'The game has already finished.' }
    }
    if (state.roundPauseUntil !== null) {
      return { state, status: 'rejected', reason: 'Next round is starting in a moment.' }
    }
    if (!isRecord(rawAction) || rawAction.type !== 'claim') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }
    const cell = rawAction.cell
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell > 8) {
      return { state, status: 'rejected', reason: 'Choose a valid cell from 1 to 9.' }
    }
    if (state.players[state.current]?.id !== actorId) {
      return { state, status: 'rejected', reason: 'It is not your turn.' }
    }
    if (state.board[cell] !== null) {
      return { state, status: 'rejected', reason: 'That cell is already taken.' }
    }
    const board = [...state.board]
    const mark: Mark = state.current === 0 ? 'X' : 'O'
    board[cell] = mark
    const result = checkLine(board)
    const needed = Math.ceil(state.bestOf / 2)
    const next: NoughtsState = {
      ...state,
      version: state.version + 1,
      board,
      winningLine: result?.line ?? null,
      notice: null,
    }

    if (result) {
      const winner = state.players[state.current]!
      const wins = { ...state.wins, [winner.id]: (state.wins[winner.id] ?? 0) + 1 }
      next.wins = wins
      next.lastRoundWinnerId = winner.id
      if ((wins[winner.id] ?? 0) >= needed) {
        next.phase = 'finished'
        next.winnerId = winner.id
        next.turnDeadline = null
        next.roundPauseUntil = null
        next.notice = `${winner.name} wins the match!`
      } else {
        const secs = Math.round(ROUND_PAUSE_MS / 1000)
        next.turnDeadline = null
        next.roundPauseUntil = now + ROUND_PAUSE_MS
        next.notice = `${winner.name} won round ${state.round}! Round ${state.round + 1} starts in ${secs}s.`
      }
      return { state: next, status: 'accepted', reason: null }
    }

    if (board.every((c) => c !== null)) {
      next.lastRoundWinnerId = 'draw'
      if (state.bestOf === 1) {
        next.phase = 'finished'
        next.winnerId = null
        next.turnDeadline = null
        next.roundPauseUntil = null
        next.notice = 'It is a draw!'
      } else {
        const secs = Math.round(ROUND_PAUSE_MS / 1000)
        next.turnDeadline = null
        next.roundPauseUntil = now + ROUND_PAUSE_MS
        next.notice = `Round ${state.round} was a draw. Round ${state.round + 1} starts in ${secs}s.`
      }
      return { state: next, status: 'accepted', reason: null }
    }

    next.current = state.current === 0 ? 1 : 0
    next.roundPauseUntil = null
    next.turnDeadline = next.turnDurationMs ? now + next.turnDurationMs : null
    return { state: next, status: 'accepted', reason: null }
  },

  advanceClock(state: NoughtsState, now: number) {
    if (state.phase !== 'playing') {
      return { state, changed: false }
    }
    if (state.roundPauseUntil !== null) {
      if (now < state.roundPauseUntil) return { state, changed: false }
      const nextRound = state.round + 1
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: nextRound,
          board: Array<Cell>(9).fill(null),
          winningLine: null,
          current: nextRound % 2 === 1 ? 0 : 1,
          roundPauseUntil: null,
          turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
          notice: `Round ${nextRound} — go!`,
        },
        changed: true,
      }
    }
    if (state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const nextCurrent = state.current === 0 ? 1 : 0
    return {
      state: {
        ...state,
        version: state.version + 1,
        current: nextCurrent,
        turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
        notice: `${state.players[state.current]?.name ?? 'Player'} ran out of time — turn skipped.`,
      },
      changed: true,
    }
  },

  skipAway: (state, playerId, now) => (state.roundPauseUntil !== null
    ? null
    : expireTurn(noughtsModule.advanceClock, state, playerId, now)),

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    const wins = { ...state.wins }
    if (previousId in wins) {
      wins[nextId] = wins[previousId]!
      delete wins[previousId]
    }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      wins,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
      lastRoundWinnerId: state.lastRoundWinnerId === previousId ? nextId : state.lastRoundWinnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => s.turnDeadline,

  getPlacements(state: NoughtsState): GamePlacement[] {
    return state.players
      .map((player) => {
        const won = state.winnerId === player.id
        const draw = state.winnerId === null && state.phase === 'finished'
        return {
          playerId: player.id,
          placement: won || draw ? 1 : 2,
          disqualified: false,
          points: state.bestOf === 1 ? (won || draw ? 1 : 0) : (state.wins[player.id] ?? 0),
        }
      })
      .sort((a, b) => a.placement - b.placement)
  },

  publicSnapshot(state: NoughtsState): GenericPublicState {
    return {
      gameKey: 'noughts-and-crosses',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.roundPauseUntil ?? state.turnDeadline,
      nextRound: state.roundPauseUntil != null,
      data: {
        bestOf: state.bestOf,
        round: state.round,
        wins: state.wins,
        board: state.board,
        current: state.current,
        winningLine: state.winningLine,
        lastRoundWinnerId: state.lastRoundWinnerId,
        roundPauseUntil: state.roundPauseUntil,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
