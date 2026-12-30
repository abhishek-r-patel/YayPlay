import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type MemoryDeckId = 'animals' | 'shapes'
export const MEMORY_DECKS: Record<MemoryDeckId, ReadonlyArray<{ id: string; symbol: string; kidSafe: boolean }>> = {
  animals: [
    { id: 'fox', symbol: '🦊', kidSafe: true },
    { id: 'owl', symbol: '🦉', kidSafe: true },
    { id: 'cat', symbol: '🐱', kidSafe: true },
    { id: 'dog', symbol: '🐶', kidSafe: true },
    { id: 'frog', symbol: '🐸', kidSafe: true },
    { id: 'panda', symbol: '🐼', kidSafe: true },
    { id: 'lion', symbol: '🦁', kidSafe: true },
    { id: 'whale', symbol: '🐳', kidSafe: true },
  ],
  shapes: [
    { id: 'star', symbol: '⭐', kidSafe: true },
    { id: 'heart', symbol: '❤️', kidSafe: true },
    { id: 'diamond', symbol: '◆', kidSafe: true },
    { id: 'apple', symbol: '🍎', kidSafe: true },
    { id: 'pizza', symbol: '🍕', kidSafe: true },
    { id: 'sun', symbol: '☀️', kidSafe: true },
    { id: 'moon', symbol: '🌙', kidSafe: true },
    { id: 'leaf', symbol: '🍀', kidSafe: true },
  ],
}

export type PlayerBoard = {
  matched: number[]
  flipped: number[]
  moves: number
  pairsFound: number
  completed: boolean
  score: number
}

export type MemoryState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  deckId: MemoryDeckId
  pairCount: 6 | 8
  layout: Array<{ id: string; symbol: string }>
  boards: Record<string, PlayerBoard>
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function shuffledLayout(deckId: MemoryDeckId, pairCount: 6 | 8): Array<{ id: string; symbol: string }> {
  const picks = MEMORY_DECKS[deckId].slice(0, pairCount)
  const deck = [...picks, ...picks].map((p) => ({ id: p.id, symbol: p.symbol }))
  const rand = new Uint32Array(deck.length)
  crypto.getRandomValues(rand)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rand[i]! % (i + 1)
    const tmp = deck[i]!
    deck[i] = deck[j]!
    deck[j] = tmp
  }
  return deck
}

export function scoreMemory(pairsFound: number, totalPairs: number, movesTaken: number): number {
  if (pairsFound <= 0) return 0
  return 100 * pairsFound + (pairsFound === totalPairs ? 500 : 0) + Math.max(0, 100 - movesTaken)
}

function finishMemory(state: MemoryState, notice: string): MemoryState {
  const sorted = [...state.players].sort((a, b) => (state.boards[b.id]?.score ?? 0) - (state.boards[a.id]?.score ?? 0))
  const top = state.boards[sorted[0]!.id]?.score ?? 0
  const winners = sorted.filter((p) => (state.boards[p.id]?.score ?? 0) === top)
  return {
    ...state,
    phase: 'finished',
    winnerId: winners.length === 1 ? winners[0]!.id : null,
    turnDeadline: null,
    notice,
  }
}

export const memoryMatchModule: GameModule<MemoryState> = {
  id: 'memory-match',
  name: 'Memory Match',
  minPlayers: 1,
  maxPlayers: 6,
  hasPrivateState: true,

  createState(gameId, players, settings: GameSettings, now): MemoryState {
    if (players.length < 1 || players.length > 6) throw new Error('Memory Match requires 1 to 6 players.')
    const deckId: MemoryDeckId = settings.deck === 'shapes' ? 'shapes' : 'animals'
    const pairCount: 6 | 8 = Number(settings.boardSize) === 12 ? 6 : 8
    const rawSec = Number(settings.roundSeconds)
    const sec = rawSec === 60 || rawSec === 90 || rawSec === 120 || rawSec === 180 ? rawSec : 120
    const layout = shuffledLayout(deckId, pairCount)
    const boards = Object.fromEntries(players.map((p) => [p.id, { matched: [], flipped: [], moves: 0, pairsFound: 0, completed: false, score: 0 }]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      deckId,
      pairCount,
      layout,
      boards,
      turnDeadline: now + sec * 1000,
      winnerId: null,
      walkover: false,
      notice: `Find all ${pairCount} pairs with the fewest moves!`,
    }
  },

  dispatch(state, actorId, rawAction): DispatchOutcome<MemoryState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    const board = state.boards[actorId]
    if (!board || board.completed) return { state, status: 'rejected', reason: 'Your board is already complete.' }
    if (!isRecord(rawAction) || rawAction.type !== 'flip') return { state, status: 'rejected', reason: 'Invalid action.' }
    const index = rawAction.index
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= state.layout.length) {
      return { state, status: 'rejected', reason: 'Invalid card.' }
    }
    if (board.matched.includes(index) || (board.flipped.length < 2 && board.flipped.includes(index))) {
      return { state, status: 'rejected', reason: 'Card already face up.' }
    }

    const baseFlipped = board.flipped.length >= 2 ? [] : board.flipped
    const flipped = [...baseFlipped, index]
    let nextBoard: PlayerBoard = { ...board, flipped }

    if (flipped.length === 2) {
      const a = state.layout[flipped[0]!]!
      const b = state.layout[flipped[1]!]!
      const moves = board.moves + 1
      if (a.id === b.id) {
        const matched = [...board.matched, flipped[0]!, flipped[1]!]
        const pairsFound = board.pairsFound + 1
        const completed = pairsFound >= state.pairCount
        nextBoard = {
          matched,
          flipped: [],
          moves,
          pairsFound,
          completed,
          score: scoreMemory(pairsFound, state.pairCount, moves),
        }
      } else {
        nextBoard = { ...board, flipped, moves, score: scoreMemory(board.pairsFound, state.pairCount, moves) }
      }
    }

    const boards = { ...state.boards, [actorId]: nextBoard }
    const updated: MemoryState = { ...state, version: state.version + 1, boards }
    if (state.players.every((p) => boards[p.id]?.completed)) {
      return { state: finishMemory(updated, 'Everyone cleared their board!'), status: 'accepted', reason: null }
    }
    return { state: updated, status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    return { state: finishMemory({ ...state, version: state.version + 1 }, 'Time up! Final scores locked.'), changed: true }
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const boards = { ...state.boards }
    if (previousId in boards) { boards[nextId] = boards[previousId]!; delete boards[previousId] }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      boards,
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

  getPlacements(state): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.boards[b.id]?.score ?? 0) - (state.boards[a.id]?.score ?? 0))
    return sorted.map((p) => {
      const pts = state.boards[p.id]?.score ?? 0
      const placement = 1 + sorted.filter((o) => (state.boards[o.id]?.score ?? 0) > pts).length
      return { playerId: p.id, placement, disqualified: false, points: pts }
    })
  },

  publicSnapshot(state): GenericPublicState {
    return {
      gameKey: 'memory-match',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        pairCount: state.pairCount,
        deckId: state.deckId,
        progress: Object.fromEntries(
          state.players.map((p) => {
            const b = state.boards[p.id]!
            return [p.id, { pairsFound: b.pairsFound, moves: b.moves, completed: b.completed, score: b.score }]
          }),
        ),
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    const board = state.boards[playerId]
    if (!board) return null
    return {
      gameKey: 'memory-match',
      gameId: state.gameId,
      version: state.version,
      data: {
        cards: state.layout.map((card, idx) =>
          board.matched.includes(idx) || board.flipped.includes(idx)
            ? { index: idx, revealed: true, symbol: card.symbol, matched: board.matched.includes(idx) }
            : { index: idx, revealed: false, symbol: '?', matched: false },
        ),
        pairsFound: board.pairsFound,
        moves: board.moves,
        score: board.score,
        completed: board.completed,
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => raw as GenericPrivateState | null,
}
