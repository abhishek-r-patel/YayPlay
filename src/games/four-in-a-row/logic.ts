import { expireTurn, isRecord, parseBestOf, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export const ROWS = 6
export const COLS = 7
export type Disc = 0 | 1 | null

export type FourState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  bestOf: 1 | 3 | 5
  turnDurationMs: number | null
  turnDeadline: number | null
  round: number
  wins: Record<string, number>
  board: Disc[] // row-major: row 0 = top, row 5 = bottom
  current: 0 | 1
  winningCells: number[] | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function emptyBoard(): Disc[] {
  return Array<Disc>(ROWS * COLS).fill(null)
}

export function findFour(board: Disc[], row: number, col: number, player: 0 | 1): number[] | null {
  const dirs: ReadonlyArray<[number, number]> = [[0, 1], [1, 0], [1, 1], [1, -1]]
  for (const [dr, dc] of dirs) {
    const line: number[] = [row * COLS + col]
    for (const sign of [-1, 1]) {
      let r = row + dr * sign
      let c = col + dc * sign
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === player) {
        line.push(r * COLS + c)
        r += dr * sign
        c += dc * sign
      }
    }
    if (line.length >= 4) return line
  }
  return null
}

export const fourInARowModule: GameModule<FourState> = {
  id: 'four-in-a-row',
  name: 'Four in a Row',
  minPlayers: 2,
  maxPlayers: 2,
  hasPrivateState: false,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): FourState {
    if (players.length !== 2) throw new Error('Four in a Row requires exactly 2 players.')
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
      round: 1,
      wins: { [players[0]!.id]: 0, [players[1]!.id]: 0 },
      board: emptyBoard(),
      current: 0,
      winningCells: null,
      winnerId: null,
      walkover: false,
      notice: null,
    }
  },

  dispatch(state: FourState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<FourState> {
    if (state.phase !== 'playing') {
      return { state, status: 'rejected', reason: 'The game has already finished.' }
    }
    if (!isRecord(rawAction) || rawAction.type !== 'drop') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }
    const col = rawAction.col
    if (typeof col !== 'number' || !Number.isInteger(col) || col < 0 || col >= COLS) {
      return { state, status: 'rejected', reason: 'Choose a column from 1 to 7.' }
    }
    if (state.players[state.current]?.id !== actorId) {
      return { state, status: 'rejected', reason: 'It is not your turn.' }
    }
    let targetRow = -1
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r * COLS + col] === null) {
        targetRow = r
        break
      }
    }
    if (targetRow === -1) {
      return { state, status: 'rejected', reason: 'That column is full.' }
    }

    const board = [...state.board]
    board[targetRow * COLS + col] = state.current
    const win = findFour(board, targetRow, col, state.current)
    const needed = Math.ceil(state.bestOf / 2)
    const next: FourState = {
      ...state,
      version: state.version + 1,
      board,
      winningCells: win,
      notice: null,
    }

    if (win) {
      const winner = state.players[state.current]!
      const wins = { ...state.wins, [winner.id]: (state.wins[winner.id] ?? 0) + 1 }
      next.wins = wins
      if ((wins[winner.id] ?? 0) >= needed) {
        next.phase = 'finished'
        next.winnerId = winner.id
        next.turnDeadline = null
        next.notice = `${winner.name} connects four and wins the match!`
      } else {
        next.round = state.round + 1
        next.board = emptyBoard()
        next.winningCells = null
        next.current = next.round % 2 === 1 ? 0 : 1
        next.turnDeadline = next.turnDurationMs ? now + next.turnDurationMs : null
        next.notice = `${winner.name} won round ${state.round}! Round ${next.round} starts.`
      }
      return { state: next, status: 'accepted', reason: null }
    }

    if (board.every((c) => c !== null)) {
      if (state.bestOf === 1) {
        next.phase = 'finished'
        next.winnerId = null
        next.turnDeadline = null
        next.notice = 'The board is full — it is a draw!'
      } else {
        next.round = state.round + 1
        next.board = emptyBoard()
        next.winningCells = null
        next.current = next.round % 2 === 1 ? 0 : 1
        next.turnDeadline = next.turnDurationMs ? now + next.turnDurationMs : null
        next.notice = `Round ${state.round} was a draw. Round ${next.round} starts.`
      }
      return { state: next, status: 'accepted', reason: null }
    }

    next.current = state.current === 0 ? 1 : 0
    next.turnDeadline = next.turnDurationMs ? now + next.turnDurationMs : null
    return { state: next, status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    return {
      state: {
        ...state,
        version: state.version + 1,
        current: state.current === 0 ? 1 : 0,
        turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
        notice: `${state.players[state.current]?.name ?? 'Player'} ran out of time — turn skipped.`,
      },
      changed: true,
    }
  },

  skipAway: (state, playerId, now) => expireTurn(fourInARowModule.advanceClock, state, playerId, now),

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
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => s.turnDeadline,

  getPlacements(state: FourState): GamePlacement[] {
    return state.players
      .map((player) => {
        const won = state.winnerId === player.id
        const draw = state.winnerId === null && state.phase === 'finished'
        return {
          playerId: player.id,
          placement: won || draw ? 1 : 2,
          disqualified: false,
          points: state.bestOf === 1 ? (won ? 500 : 0) : (state.wins[player.id] ?? 0) * 500,
        }
      })
      .sort((a, b) => a.placement - b.placement)
  },

  publicSnapshot(state: FourState): GenericPublicState {
    return {
      gameKey: 'four-in-a-row',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        bestOf: state.bestOf,
        round: state.round,
        wins: state.wins,
        board: state.board,
        current: state.current,
        winningCells: state.winningCells,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
