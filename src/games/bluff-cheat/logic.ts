import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type BluffCard = {
  id: string
  rank: string
  suit: '♠' | '♥' | '♦' | '♣'
  color: 'red' | 'black'
}

export type LastPlay = {
  playerId: string
  declaredRank: string
  cards: BluffCard[]
}

export type BluffState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  hands: Record<string, BluffCard[]>
  pile: BluffCard[]
  current: number
  rankIndex: number
  lastPlay: LastPlay | null
  bluffDeadline: number | null
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

export const BLUFF_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
const SUITS: Array<{ suit: BluffCard['suit']; color: BluffCard['color'] }> = [
  { suit: '♠', color: 'black' },
  { suit: '♥', color: 'red' },
  { suit: '♦', color: 'red' },
  { suit: '♣', color: 'black' },
]
const BLUFF_WINDOW_MS = 6000

function buildDeck(): BluffCard[] {
  const deck: BluffCard[] = []
  let idx = 0
  for (const s of SUITS) {
    for (const r of BLUFF_RANKS) {
      deck.push({ id: `${r}${s.suit}-${idx++}`, rank: r, suit: s.suit, color: s.color })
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

function advanceAfterPlay(state: BluffState, noticePrefix: string): BluffState {
  // Check if the player who made lastPlay has an empty hand (survived the call window!)
  if (state.lastPlay) {
    const hand = state.hands[state.lastPlay.playerId] ?? []
    if (hand.length === 0) {
      const winner = state.players.find((p) => p.id === state.lastPlay!.playerId) ?? null
      return {
        ...state,
        phase: 'finished',
        lastPlay: null,
        bluffDeadline: null,
        turnDeadline: null,
        winnerId: winner ? winner.id : null,
        notice: winner
          ? `${noticePrefix}${winner.name} emptied their hand and wins!`
          : `${noticePrefix}Match finished!`,
      }
    }
  }
  const nextIdx = (state.current + 1) % state.players.length
  const nextRankIndex = (state.rankIndex + 1) % BLUFF_RANKS.length
  return {
    ...state,
    current: nextIdx,
    rankIndex: nextRankIndex,
    lastPlay: null,
    bluffDeadline: null,
    turnDeadline: null,
    notice: `${noticePrefix}${state.players[nextIdx]!.name}'s turn — declare ${BLUFF_RANKS[nextRankIndex]!}.`,
  }
}

export const bluffCheatModule: GameModule<BluffState> = {
  id: 'bluff-cheat',
  name: 'Bluff / Cheat',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: true,

  createState(gameId, players, _settings: GameSettings, _now): BluffState {
    if (players.length < 2 || players.length > 8) throw new Error('Bluff / Cheat requires 2 to 8 players.')
    const deck = buildDeck()
    const hands: Record<string, BluffCard[]> = Object.fromEntries(players.map((p) => [p.id, []]))
    deck.forEach((card, idx) => {
      const p = players[idx % players.length]!
      hands[p.id]!.push(card)
    })
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      hands,
      pile: [],
      current: 0,
      rankIndex: 0,
      lastPlay: null,
      bluffDeadline: null,
      turnDeadline: null,
      winnerId: null,
      walkover: false,
      notice: `${players[0]!.name} opens — play 1–4 cards face down as ${BLUFF_RANKS[0]!}.`,
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<BluffState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }

    if (rawAction.type === 'play') {
      if (state.lastPlay !== null) return { state, status: 'rejected', reason: 'Bluff call window is open.' }
      const active = state.players[state.current]
      if (!active || active.id !== actorId) return { state, status: 'rejected', reason: 'Not your turn.' }
      if (!Array.isArray(rawAction.cardIds) || rawAction.cardIds.length < 1 || rawAction.cardIds.length > 4) {
        return { state, status: 'rejected', reason: 'Play between 1 and 4 cards.' }
      }
      const ids = rawAction.cardIds.filter((x): x is string => typeof x === 'string')
      const uniqueIds = Array.from(new Set(ids))
      if (uniqueIds.length !== rawAction.cardIds.length) return { state, status: 'rejected', reason: 'Duplicate card.' }
      const hand = state.hands[actorId] ?? []
      const played = uniqueIds.map((id) => hand.find((c) => c.id === id)).filter((c): c is BluffCard => Boolean(c))
      if (played.length !== uniqueIds.length) return { state, status: 'rejected', reason: 'Card not in hand.' }

      const declaredRank = BLUFF_RANKS[state.rankIndex]!
      const nextHand = hand.filter((c) => !uniqueIds.includes(c.id))
      return {
        state: {
          ...state,
          version: state.version + 1,
          hands: { ...state.hands, [actorId]: nextHand },
          pile: [...state.pile, ...played],
          lastPlay: { playerId: actorId, declaredRank, cards: played },
          bluffDeadline: now + BLUFF_WINDOW_MS,
          turnDeadline: now + BLUFF_WINDOW_MS,
          notice: `${active.name} played ${played.length} card${played.length === 1 ? '' : 's'} as ${declaredRank}! Call BLUFF!`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'bluff') {
      if (!state.lastPlay) return { state, status: 'rejected', reason: 'No play to challenge.' }
      if (actorId === state.lastPlay.playerId) return { state, status: 'rejected', reason: 'Cannot call bluff on yourself.' }
      if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }

      const callerName = state.players.find((p) => p.id === actorId)?.name ?? 'Player'
      const liarsName = state.players.find((p) => p.id === state.lastPlay!.playerId)?.name ?? 'Player'
      const wasHonest = state.lastPlay.cards.every((c) => c.rank === state.lastPlay!.declaredRank)
      const loserId = wasHonest ? actorId : state.lastPlay.playerId
      const pileSize = state.pile.length
      const nextHands = {
        ...state.hands,
        [loserId]: [...(state.hands[loserId] ?? []), ...state.pile],
      }
      const msg = wasHonest
        ? `${callerName} called BLUFF — WRONG! ${liarsName} told the truth. ${callerName} takes ${pileSize} cards. `
        : `${callerName} caught ${liarsName} BLUFFING! ${liarsName} takes ${pileSize} cards. `

      return {
        state: advanceAfterPlay(
          {
            ...state,
            version: state.version + 1,
            hands: nextHands,
            pile: [],
          },
          msg,
        ),
        status: 'accepted',
        reason: null,
      }
    }

    return { state, status: 'rejected', reason: 'Invalid action.' }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || !state.lastPlay || state.bluffDeadline === null || now < state.bluffDeadline) {
      return { state, changed: false }
    }
    return {
      state: advanceAfterPlay({ ...state, version: state.version + 1 }, 'No bluff called. '),
      changed: true,
    }
  },

  // The call window already closes by itself, so only the player about to lay cards can stall.
  skipAway(state, playerId) {
    const active = state.players[state.current]
    if (state.phase !== 'playing' || state.lastPlay || active?.id !== playerId) return null
    return advanceAfterPlay({ ...state, version: state.version + 1 }, `${active.name} is away — turn skipped. `)
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const hands = { ...state.hands }
    if (previousId in hands) {
      hands[nextId] = hands[previousId]!
      delete hands[previousId]
    }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      hands,
      lastPlay: state.lastPlay && state.lastPlay.playerId === previousId
        ? { ...state.lastPlay, playerId: nextId }
        : state.lastPlay,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => s.bluffDeadline,

  getPlacements(state): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.hands[a.id]?.length ?? 0) - (state.hands[b.id]?.length ?? 0))
    let rank = 1
    return sorted.map((p, idx) => {
      const count = state.hands[p.id]?.length ?? 0
      const prevCount = idx > 0 ? (state.hands[sorted[idx - 1]!.id]?.length ?? 0) : count
      if (idx > 0 && count > prevCount) rank = idx + 1
      return {
        playerId: p.id,
        placement: rank,
        disqualified: false,
        points: Math.max(0, 52 - count),
      }
    })
  },

  publicSnapshot(state): GenericPublicState {
    // Never leak card identities in pile or other players' hands!
    const handCounts = Object.fromEntries(state.players.map((p) => [p.id, state.hands[p.id]?.length ?? 0]))
    return {
      gameKey: 'bluff-cheat',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.bluffDeadline,
      data: {
        handCounts,
        pileSize: state.pile.length,
        current: state.current,
        declaredRank: BLUFF_RANKS[state.rankIndex]!,
        lastPlay: state.lastPlay
          ? {
              playerId: state.lastPlay.playerId,
              declaredRank: state.lastPlay.declaredRank,
              count: state.lastPlay.cards.length,
            }
          : null,
        bluffOpen: state.lastPlay !== null,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    const hand = state.hands[playerId]
    if (!hand) return null
    return {
      gameKey: 'bluff-cheat',
      gameId: state.gameId,
      version: state.version,
      data: { hand },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => (isRecord(raw) ? (raw as GenericPrivateState) : null),
}
