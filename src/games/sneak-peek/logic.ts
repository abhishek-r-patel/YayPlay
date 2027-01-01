import { isRecord, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type SneakCard = {
  id: string
  rank: string
  suit: '♠' | '♥' | '♦' | '♣' | '★'
}

export type PowerKind = 'peek-own' | 'peek-other' | 'swap' | 'king'
export type SneakStage = 'peek' | 'turn' | 'holding' | 'power' | 'reveal'
export type CardSpot = { ownerId: string; slot: number }
export type SeenCard = CardSpot & { card: SneakCard }
export type RoundResult = {
  hands: Record<string, SneakCard[]>
  totals: Record<string, number>
}

export type SneakState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  stage: SneakStage
  hands: Record<string, SneakCard[]>
  deck: SneakCard[]
  discard: SneakCard[]
  current: number
  drawn: SneakCard | null
  power: PowerKind | null
  looked: CardSpot | null
  seen: Record<string, { cards: SeenCard[]; until: number }>
  ready: string[]
  callerId: string | null
  finalTurnsLeft: number
  round: number
  roundLimit: number | null
  totals: Record<string, number>
  points: Record<string, number>
  lastRound: RoundResult | null
  turnMs: number | null
  deadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string
}

export const HAND_SIZE = 4
export const PEEK_SHOW_MS = 5_000
export const PEEK_STAGE_MS = 30_000
export const REVEAL_MS = 10_000
export const AWAY_MS = 60_000
export const CALL_PENALTY = 10
const SCORE_TARGET = 100
const INITIAL_PEEK_SLOTS = [2, 3]

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
const SUITS = ['♠', '♥', '♦', '♣'] as const

export function cardValue(card: SneakCard): number {
  if (card.rank === 'Joker') return 0
  if (card.rank === 'A') return 1
  if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10
  return Number(card.rank)
}

export function powerOf(card: SneakCard): PowerKind | null {
  if (card.rank === '7' || card.rank === '8') return 'peek-own'
  if (card.rank === '9' || card.rank === '10') return 'peek-other'
  if (card.rank === 'J' || card.rank === 'Q') return 'swap'
  if (card.rank === 'K') return 'king'
  return null
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  const rand = new Uint32Array(out.length)
  crypto.getRandomValues(rand)
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand[i]! % (i + 1)
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return out
}

function buildDeck(): SneakCard[] {
  const deck: SneakCard[] = SUITS.flatMap((suit) => RANKS.map((rank) => ({ id: `${rank}${suit}`, rank, suit })))
  deck.push({ id: 'joker-1', rank: 'Joker', suit: '★' }, { id: 'joker-2', rank: 'Joker', suit: '★' })
  return shuffle(deck)
}

function nameOf(state: SneakState, id: string): string {
  return state.players.find((p) => p.id === id)?.name ?? 'Player'
}

function deal(state: SneakState, now: number): SneakState {
  const deck = buildDeck()
  const hands = Object.fromEntries(state.players.map((p) => [p.id, deck.splice(0, HAND_SIZE)]))
  return {
    ...state,
    stage: 'peek',
    hands,
    discard: deck.splice(0, 1),
    deck,
    current: (state.round - 1) % state.players.length,
    drawn: null,
    power: null,
    looked: null,
    seen: {},
    ready: [],
    callerId: null,
    finalTurnsLeft: 0,
    lastRound: null,
    deadline: now + PEEK_STAGE_MS,
    notice: `Round ${state.round}: peek at two of your cards.`,
  }
}

function turnDeadlineFor(state: SneakState, now: number): number | null {
  if (state.turnMs !== null) return now + state.turnMs
  return state.players[state.current]?.connected === false ? now + AWAY_MS : null
}

function startTurn(state: SneakState, now: number, notice: string): SneakState {
  const next: SneakState = { ...state, stage: 'turn', drawn: null, power: null, looked: null }
  return {
    ...next,
    deadline: turnDeadlineFor(next, now),
    notice: `${notice}${next.players[next.current]!.name}'s turn.`,
  }
}

function endRound(state: SneakState, now: number, notice: string): SneakState {
  const roundTotals: Record<string, number> = Object.fromEntries(
    state.players.map((p) => [p.id, (state.hands[p.id] ?? []).reduce((sum, card) => sum + cardValue(card), 0)]),
  )
  const caller = state.callerId
  if (caller !== null) {
    const beaten = state.players.some((p) => p.id !== caller && roundTotals[p.id]! <= roundTotals[caller]!)
    if (beaten) roundTotals[caller]! += CALL_PENALTY
  }
  const totals = { ...state.totals }
  const points = { ...state.points }
  for (const p of state.players) {
    totals[p.id] = (totals[p.id] ?? 0) + roundTotals[p.id]!
    points[p.id] = (points[p.id] ?? 0) + Math.max(0, SCORE_TARGET - roundTotals[p.id]!)
  }
  const over = state.roundLimit === null
    ? state.players.some((p) => totals[p.id]! >= SCORE_TARGET)
    : state.round >= state.roundLimit
  const best = Math.min(...state.players.map((p) => totals[p.id]!))
  const leaders = state.players.filter((p) => totals[p.id] === best)
  const winner = over && leaders.length === 1 ? leaders[0]! : null
  return {
    ...state,
    phase: over ? 'finished' : 'playing',
    stage: 'reveal',
    drawn: null,
    power: null,
    looked: null,
    seen: {},
    totals,
    points,
    lastRound: { hands: state.hands, totals: roundTotals },
    deadline: over ? null : now + REVEAL_MS,
    winnerId: winner?.id ?? null,
    notice: over
      ? `${notice}${winner ? `${winner.name} has the lowest total and wins!` : 'The match ends in a tie!'}`
      : `${notice}Round ${state.round} is over.`,
  }
}

function endTurn(state: SneakState, now: number, notice: string): SneakState {
  let finalTurnsLeft = state.finalTurnsLeft
  if (state.callerId !== null && state.players[state.current]!.id !== state.callerId) finalTurnsLeft -= 1
  if (state.callerId !== null && finalTurnsLeft <= 0) return endRound({ ...state, finalTurnsLeft: 0 }, now, notice)
  return startTurn({ ...state, finalTurnsLeft, current: (state.current + 1) % state.players.length }, now, notice)
}

function drawCard(state: SneakState): { state: SneakState; card: SneakCard } {
  let { deck, discard } = state
  if (deck.length === 0) {
    deck = shuffle(discard.slice(0, -1))
    discard = discard.slice(-1)
  }
  return { state: { ...state, deck: deck.slice(1), discard }, card: deck[0]! }
}

function withSeen(state: SneakState, viewerId: string, spots: CardSpot[], now: number): SneakState {
  const cards = spots.map((spot) => ({ ...spot, card: state.hands[spot.ownerId]![spot.slot]! }))
  return { ...state, seen: { ...state.seen, [viewerId]: { cards, until: now + PEEK_SHOW_MS } } }
}

function swapCards(state: SneakState, a: CardSpot, b: CardSpot): SneakState {
  const hands = Object.fromEntries(Object.entries(state.hands).map(([id, hand]) => [id, [...hand]]))
  const first = hands[a.ownerId]![a.slot]!
  hands[a.ownerId]![a.slot] = hands[b.ownerId]![b.slot]!
  hands[b.ownerId]![b.slot] = first
  return { ...state, hands }
}

function isSlot(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < HAND_SIZE
}

/** Returns the next state, or the reason the action is not allowed. */
function applyAction(state: SneakState, actorId: string, action: Record<string, unknown>, now: number): SneakState | string {
  if (!state.players.some((p) => p.id === actorId)) return 'Not a player.'

  if (action.type === 'peek-start') {
    if (state.stage !== 'peek') return 'The opening peek is over.'
    if (state.ready.includes(actorId)) return 'You already peeked.'
    const ready = [...state.ready, actorId]
    const next = withSeen({ ...state, ready }, actorId, INITIAL_PEEK_SLOTS.map((slot) => ({ ownerId: actorId, slot })), now)
    return ready.length === state.players.length ? startTurn(next, now, '') : next
  }

  if (state.stage === 'peek' || state.stage === 'reveal') return 'Wait for the next turn.'
  if (state.players[state.current]!.id !== actorId) return 'Not your turn.'
  const me = nameOf(state, actorId)

  if (state.stage === 'turn') {
    if (action.type === 'draw') {
      const drawn = drawCard(state)
      return { ...drawn.state, stage: 'holding', drawn: drawn.card, notice: `${me} drew a card.` }
    }
    if (action.type === 'take') {
      const top = state.discard[state.discard.length - 1]
      if (!top) return 'The discard pile is empty.'
      if (!isSlot(action.slot)) return 'Choose one of your cards.'
      const hand = [...state.hands[actorId]!]
      const old = hand[action.slot]!
      hand[action.slot] = top
      return endTurn(
        { ...state, hands: { ...state.hands, [actorId]: hand }, discard: [...state.discard.slice(0, -1), old] },
        now,
        `${me} took ${top.rank}${top.suit} into card ${action.slot + 1}. `,
      )
    }
    if (action.type === 'call') {
      if (state.callerId !== null) return 'Last round was already called.'
      return endTurn(
        { ...state, callerId: actorId, finalTurnsLeft: state.players.length - 1 },
        now,
        `${me} called last round! `,
      )
    }
    return 'Draw, take the discard or call last round.'
  }

  if (state.stage === 'holding') {
    const drawn = state.drawn!
    if (action.type === 'swap') {
      if (!isSlot(action.slot)) return 'Choose one of your cards.'
      const hand = [...state.hands[actorId]!]
      const old = hand[action.slot]!
      hand[action.slot] = drawn
      return endTurn(
        { ...state, drawn: null, hands: { ...state.hands, [actorId]: hand }, discard: [...state.discard, old] },
        now,
        `${me} swapped card ${action.slot + 1}. `,
      )
    }
    if (action.type === 'discard') {
      const next = { ...state, drawn: null, discard: [...state.discard, drawn] }
      const power = powerOf(drawn)
      if (!power) return endTurn(next, now, `${me} discarded ${drawn.rank}${drawn.suit}. `)
      return { ...next, stage: 'power', power, notice: `${me} discarded ${drawn.rank}${drawn.suit} and may use its power.` }
    }
    return 'Swap or discard the drawn card.'
  }

  if (action.type === 'skip') return endTurn(state, now, `${me} finished. `)
  if (action.type !== 'power') return 'Use the power or skip it.'

  if (state.power === 'king' && state.looked) {
    if (!isSlot(action.ownSlot)) return 'Choose one of your cards.'
    return endTurn(
      swapCards(state, { ownerId: actorId, slot: action.ownSlot }, state.looked),
      now,
      `${me} swapped card ${action.ownSlot + 1} with ${nameOf(state, state.looked.ownerId)}'s card ${state.looked.slot + 1}. `,
    )
  }

  const targetId = state.power === 'peek-own' ? actorId : action.targetId
  if (typeof targetId !== 'string' || !state.hands[targetId] || !isSlot(action.slot)) return 'Choose a card.'
  if (targetId === state.callerId && targetId !== actorId) return 'The caller’s cards are locked.'
  if ((state.power === 'peek-other' || state.power === 'swap') && targetId === actorId) return 'Choose another player’s card.'
  const spot: CardSpot = { ownerId: targetId, slot: action.slot }
  const whose = targetId === actorId ? 'their own' : `${nameOf(state, targetId)}'s`

  if (state.power === 'swap') {
    if (!isSlot(action.ownSlot)) return 'Choose one of your cards.'
    return endTurn(
      swapCards(state, { ownerId: actorId, slot: action.ownSlot }, spot),
      now,
      `${me} swapped card ${action.ownSlot + 1} with ${whose} card ${action.slot + 1}. `,
    )
  }
  const peeked = withSeen(state, actorId, [spot], now)
  const notice = `${me} peeked at ${whose} card ${action.slot + 1}. `
  if (state.power === 'king') return { ...peeked, looked: spot, notice }
  return endTurn(peeked, now, notice)
}

function expire(state: SneakState, now: number): SneakState {
  if (state.stage === 'reveal') return deal({ ...state, round: state.round + 1 }, now)
  if (state.stage === 'peek') {
    const late = state.players.filter((p) => !state.ready.includes(p.id))
    const shown = late.reduce(
      (next, p) => withSeen(next, p.id, INITIAL_PEEK_SLOTS.map((slot) => ({ ownerId: p.id, slot })), now),
      state,
    )
    return startTurn(shown, now, '')
  }
  const me = nameOf(state, state.players[state.current]!.id)
  if (state.stage === 'power') return endTurn(state, now, `${me} ran out of time. `)
  const drawn = state.stage === 'holding' ? { state, card: state.drawn! } : drawCard(state)
  return endTurn(
    { ...drawn.state, drawn: null, discard: [...drawn.state.discard, drawn.card] },
    now,
    `${me} ran out of time and discarded ${drawn.card.rank}${drawn.card.suit}. `,
  )
}

function renameKey<T>(record: Record<string, T>, previousId: string, nextId: string): Record<string, T> {
  if (!(previousId in record)) return record
  const { [previousId]: value, ...rest } = record
  return { ...rest, [nextId]: value! }
}

export const sneakPeekModule: GameModule<SneakState> = {
  id: 'sneak-peek',
  name: 'Sneak Peek',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: true,

  createState(gameId, players, settings: GameSettings, now): SneakState {
    if (players.length < 2 || players.length > 8) throw new Error('Sneak Peek requires 2 to 8 players.')
    const length = String(settings.matchLength ?? '1')
    const roster = players.map((p) => ({ ...p }))
    const zero = Object.fromEntries(roster.map((p) => [p.id, 0]))
    return deal({
      gameId,
      version: 0,
      phase: 'playing',
      players: roster,
      stage: 'peek',
      hands: {},
      deck: [],
      discard: [],
      current: 0,
      drawn: null,
      power: null,
      looked: null,
      seen: {},
      ready: [],
      callerId: null,
      finalTurnsLeft: 0,
      round: 1,
      roundLimit: length === 'to100' ? null : length === '3' ? 3 : length === '5' ? 5 : 1,
      totals: zero,
      points: { ...zero },
      lastRound: null,
      turnMs: parseTurnMs(settings),
      deadline: null,
      winnerId: null,
      walkover: false,
      notice: '',
    }, now)
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<SneakState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction)) return { state, status: 'rejected', reason: 'Invalid action.' }
    const result = applyAction(state, actorId, rawAction, now)
    if (typeof result === 'string') return { state, status: 'rejected', reason: result }
    return { state: { ...result, version: state.version + 1 }, status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing') return { state, changed: false }
    const live = Object.entries(state.seen).filter(([, entry]) => entry.until > now)
    let next = live.length === Object.keys(state.seen).length ? state : { ...state, seen: Object.fromEntries(live) }
    if (next.deadline !== null && now >= next.deadline) next = expire(next, now)
    if (next === state) return { state, changed: false }
    return { state: { ...next, version: state.version + 1 }, changed: true }
  },

  skipAway(state, playerId, now) {
    const onTurn = state.stage === 'turn' || state.stage === 'holding' || state.stage === 'power'
    if (state.phase !== 'playing' || !onTurn || state.players[state.current]?.id !== playerId) return null
    return { ...expire(state, now), version: state.version + 1 }
  },

  setConnection(state, playerId, connected, now) {
    const next = {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)),
    }
    const onTurn = next.stage === 'turn' || next.stage === 'holding' || next.stage === 'power'
    if (next.turnMs === null && onTurn && next.players[next.current]?.id === playerId) {
      next.deadline = turnDeadlineFor(next, now)
    }
    return next
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const swapId = (id: string) => (id === previousId ? nextId : id)
    const spot = <T extends CardSpot>(value: T): T => ({ ...value, ownerId: swapId(value.ownerId) })
    const seen = Object.fromEntries(Object.entries(state.seen).map(([id, entry]) => [
      swapId(id), { ...entry, cards: entry.cards.map(spot) },
    ]))
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      hands: renameKey(state.hands, previousId, nextId),
      totals: renameKey(state.totals, previousId, nextId),
      points: renameKey(state.points, previousId, nextId),
      lastRound: state.lastRound && {
        hands: renameKey(state.lastRound.hands, previousId, nextId),
        totals: renameKey(state.lastRound.totals, previousId, nextId),
      },
      seen,
      looked: state.looked && spot(state.looked),
      ready: state.ready.map(swapId),
      callerId: state.callerId === previousId ? nextId : state.callerId,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => s.deadline,

  getPlacements(state): GamePlacement[] {
    const total = (id: string) => state.totals[id] ?? 0
    const sorted = [...state.players].sort((a, b) => total(a.id) - total(b.id))
    return sorted.map((p) => ({
      playerId: p.id,
      placement: 1 + sorted.filter((other) => total(other.id) < total(p.id)).length,
      disqualified: false,
      points: state.points[p.id] ?? 0,
    }))
  },

  publicSnapshot(state): GenericPublicState {
    // Face-down cards stay on the host; only the discard top and end-of-round reveals are public.
    const onTurn = state.phase === 'playing' && state.stage !== 'peek' && state.stage !== 'reveal'
    return {
      gameKey: 'sneak-peek',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.deadline,
      data: {
        stage: state.stage,
        current: onTurn ? state.current : -1,
        power: state.power,
        callerId: state.callerId,
        round: state.round,
        roundLimit: state.roundLimit,
        deckCount: state.deck.length,
        discardTop: state.discard[state.discard.length - 1] ?? null,
        ready: state.ready,
        totals: state.totals,
        lastRound: state.lastRound,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    if (!state.hands[playerId]) return null
    const isCurrent = state.players[state.current]?.id === playerId
    return {
      gameKey: 'sneak-peek',
      gameId: state.gameId,
      version: state.version,
      data: {
        seen: state.seen[playerId]?.cards ?? [],
        drawn: isCurrent ? state.drawn : null,
        looked: isCurrent ? state.looked : null,
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => (isRecord(raw) ? (raw as GenericPrivateState) : null),
}
