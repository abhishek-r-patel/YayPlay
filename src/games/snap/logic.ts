import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type SnapCard = {
  rank: string
  suit: '♠' | '♥' | '♦' | '♣'
  color: 'red' | 'black'
}

export type SnapState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  dealMs: number
  deck: SnapCard[]
  pile: SnapCard[]
  snapWindowOpen: boolean
  snapDeadline: number | null
  nextDealAt: number | null
  scores: Record<string, number>
  lastWinnerId: string | null
  lastSnapLabel: string | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
const SUITS: Array<{ suit: SnapCard['suit']; color: SnapCard['color'] }> = [
  { suit: '♠', color: 'black' },
  { suit: '♥', color: 'red' },
  { suit: '♦', color: 'red' },
  { suit: '♣', color: 'black' },
]
const SNAP_WINDOW_MS = 2200

function buildShuffledDeck(): SnapCard[] {
  const deck: SnapCard[] = []
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ rank: r, suit: s.suit, color: s.color })
    }
  }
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

function isMatch(pile: SnapCard[]): boolean {
  if (pile.length < 2) return false
  return pile[pile.length - 1]!.rank === pile[pile.length - 2]!.rank
}

function finishSnap(state: SnapState, notice: string): SnapState {
  const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
  const top = state.scores[sorted[0]!.id] ?? 0
  const winners = sorted.filter((p) => (state.scores[p.id] ?? 0) === top)
  return {
    ...state,
    phase: 'finished',
    snapWindowOpen: false,
    snapDeadline: null,
    nextDealAt: null,
    winnerId: winners.length === 1 ? winners[0]!.id : null,
    notice,
  }
}

export const snapModule: GameModule<SnapState> = {
  id: 'snap',
  name: 'Snap!',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): SnapState {
    if (players.length < 2 || players.length > 8) throw new Error('Snap! requires 2 to 8 players.')
    const speed = String(settings.dealSpeed ?? 'normal')
    const dealMs = speed === 'fast' ? 1000 : speed === 'relaxed' ? 2200 : 1500
    const deck = buildShuffledDeck()
    const firstCard = deck.pop()!
    const scores = Object.fromEntries(players.map((p) => [p.id, 0]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      dealMs,
      deck,
      pile: [firstCard],
      snapWindowOpen: false,
      snapDeadline: null,
      nextDealAt: now + dealMs,
      scores,
      lastWinnerId: null,
      lastSnapLabel: null,
      winnerId: null,
      walkover: false,
      notice: 'Watch the pile! Tap SNAP! whenever two consecutive cards match rank.',
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<SnapState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }
    if (!isRecord(rawAction) || rawAction.type !== 'snap') return { state, status: 'rejected', reason: 'Invalid action.' }

    if (!state.snapWindowOpen || !isMatch(state.pile)) {
      return {
        state,
        status: 'rejected',
        reason: 'No rank match right now — no penalty!',
      }
    }

    const pileSize = state.pile.length
    const playerName = state.players.find((p) => p.id === actorId)?.name ?? 'Player'
    const scores = { ...state.scores, [actorId]: (state.scores[actorId] ?? 0) + pileSize }
    const nextBase: SnapState = {
      ...state,
      version: state.version + 1,
      scores,
      pile: [],
      snapWindowOpen: false,
      snapDeadline: null,
      lastWinnerId: actorId,
      lastSnapLabel: `${playerName} snapped +${pileSize}!`,
      notice: `${playerName} snapped! +${pileSize} cards!`,
    }

    if (state.deck.length === 0) {
      return { state: finishSnap(nextBase, `${playerName} snapped the final pile (+${pileSize})!`), status: 'accepted', reason: null }
    }
    return { state: { ...nextBase, nextDealAt: now + state.dealMs }, status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing') return { state, changed: false }

    if (state.snapWindowOpen && state.snapDeadline !== null && now >= state.snapDeadline) {
      if (state.deck.length === 0) {
        return { state: finishSnap({ ...state, version: state.version + 1 }, 'Snap window missed — deck empty!'), changed: true }
      }
      return {
        state: {
          ...state,
          version: state.version + 1,
          snapWindowOpen: false,
          snapDeadline: null,
          nextDealAt: now + state.dealMs,
          notice: 'Nobody snapped in time! Dealing continues…',
        },
        changed: true,
      }
    }

    if (!state.snapWindowOpen && state.nextDealAt !== null && now >= state.nextDealAt) {
      if (state.deck.length === 0) {
        return { state: finishSnap({ ...state, version: state.version + 1 }, 'All 52 cards dealt!'), changed: true }
      }
      const nextDeck = [...state.deck]
      const card = nextDeck.pop()!
      const nextPile = [...state.pile, card]
      const matched = isMatch(nextPile)
      return {
        state: {
          ...state,
          version: state.version + 1,
          deck: nextDeck,
          pile: nextPile,
          snapWindowOpen: matched,
          snapDeadline: matched ? now + SNAP_WINDOW_MS : null,
          nextDealAt: matched ? null : now + state.dealMs,
          notice: matched ? `MATCH on ${card.rank}! Tap SNAP! now!` : `Dealt ${card.rank}${card.suit} (${nextDeck.length} left)`,
        },
        changed: true,
      }
    }

    return { state, changed: false }
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const scores = { ...state.scores }
    if (previousId in scores) {
      scores[nextId] = scores[previousId] ?? 0
      delete scores[previousId]
    }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      scores,
      lastWinnerId: state.lastWinnerId === previousId ? nextId : state.lastWinnerId,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => (s.snapWindowOpen ? s.snapDeadline : s.nextDealAt),

  getPlacements(state): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    let rank = 1
    return sorted.map((p, idx) => {
      const score = state.scores[p.id] ?? 0
      const prevScore = idx > 0 ? (state.scores[sorted[idx - 1]!.id] ?? 0) : score
      if (idx > 0 && score < prevScore) rank = idx + 1
      return { playerId: p.id, placement: rank, disqualified: false, points: score }
    })
  },

  publicSnapshot(state): GenericPublicState {
    const topCard = state.pile[state.pile.length - 1] ?? null
    const prevCard = state.pile[state.pile.length - 2] ?? null
    return {
      gameKey: 'snap',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.snapWindowOpen ? state.snapDeadline : state.nextDealAt,
      data: {
        deckCount: state.deck.length,
        pileSize: state.pile.length,
        topCard,
        prevCard,
        snapWindowOpen: state.snapWindowOpen,
        scores: state.scores,
        lastSnapLabel: state.lastSnapLabel,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: (): GenericPrivateState | null => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
