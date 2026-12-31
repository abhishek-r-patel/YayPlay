import { isRecord, parseTurnMs } from '../adapter'
import type {
  DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState,
} from '../adapter'
import type { GameSettings } from '../registry'

export type Suit = 'S' | 'H' | 'D' | 'C'
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'
export type PlayingCard = { id: string; suit: Suit; rank: Rank }

export type HandStatus = 'playing' | 'stand' | 'bust' | 'blackjack'
export type PlayerHand = {
  cards: PlayingCard[]
  bet: number
  status: HandStatus
  outcome?: 'blackjack' | 'win' | 'push' | 'lose'
}

export type Make21Stage = 'betting' | 'acting' | 'round-ended'

export type Make21State = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: Make21Stage
  players: GamePlayer[]
  totalRounds: number
  round: number
  turnDurationMs: number | null
  turnDeadline: number | null
  deck: PlayingCard[]
  dealerHand: PlayingCard[]
  chips: Record<string, number>
  hands: Record<string, PlayerHand[]>
  betsPlaced: Record<string, boolean>
  activePlayerIndex: number
  activeHandIndex: number
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

const SUITS: Suit[] = ['S', 'H', 'D', 'C']
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export function rankValue(rank: Rank): number {
  if (rank === 'A') return 11
  if (rank === 'J' || rank === 'Q' || rank === 'K') return 10
  return Number(rank)
}

export function handTotal(cards: PlayingCard[]): number {
  let total = 0
  let aces = 0
  for (const card of cards) {
    total += rankValue(card.rank)
    if (card.rank === 'A') aces++
  }
  while (total > 21 && aces > 0) {
    total -= 10
    aces--
  }
  return total
}

export function isNaturalBlackjack(cards: PlayingCard[]): boolean {
  return cards.length === 2 && handTotal(cards) === 21
}

export function canSplitHand(hand: PlayerHand, chips: number): boolean {
  return hand.status === 'playing' &&
    hand.bet > 0 &&
    hand.cards.length === 2 &&
    rankValue(hand.cards[0]!.rank) === rankValue(hand.cards[1]!.rank) &&
    chips >= hand.bet
}

export function canDoubleDown(hand: PlayerHand, chips: number): boolean {
  return hand.status === 'playing' && hand.bet > 0 && hand.cards.length === 2 && chips >= hand.bet
}

function shuffledShoe(): PlayingCard[] {
  const deck: PlayingCard[] = []
  let idx = 0
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ id: `${d}-${suit}-${rank}-${idx++}`, suit, rank })
      }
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

function drawCard(deck: PlayingCard[]): { card: PlayingCard; deck: PlayingCard[] } {
  const source = deck.length > 0 ? deck : shuffledShoe()
  return { card: source[0]!, deck: source.slice(1) }
}

export function formatCard(card: PlayingCard): string {
  const sym: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' }
  return `${card.rank}${sym[card.suit]}`
}

function advanceToNextActive(state: Make21State, now: number): Make21State {
  let pIdx = state.activePlayerIndex
  let hIdx = state.activeHandIndex

  while (pIdx < state.players.length) {
    const player = state.players[pIdx]!
    const pHands = state.hands[player.id] ?? []
    while (hIdx < pHands.length) {
      if (pHands[hIdx]!.status === 'playing') {
        return {
          ...state,
          activePlayerIndex: pIdx,
          activeHandIndex: hIdx,
          turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
        }
      }
      hIdx++
    }
    pIdx++
    hIdx = 0
  }

  // All players done -> Dealer plays (stands on all 17s including soft 17)
  let deck = state.deck
  const dealerHand = [...state.dealerHand]
  while (handTotal(dealerHand) < 17) {
    const drawn = drawCard(deck)
    dealerHand.push(drawn.card)
    deck = drawn.deck
  }
  const dealerTotal = handTotal(dealerHand)
  const dealerBJ = isNaturalBlackjack(dealerHand)
  const chips = { ...state.chips }
  const settledHands: Record<string, PlayerHand[]> = {}

  for (const player of state.players) {
    const list = (state.hands[player.id] ?? []).map((hand): PlayerHand => {
      const total = handTotal(hand.cards)
      if (hand.status === 'bust') {
        return { ...hand, outcome: 'lose' }
      }
      if (hand.status === 'blackjack') {
        if (dealerBJ) {
          chips[player.id] = (chips[player.id] ?? 0) + hand.bet
          return { ...hand, outcome: 'push' }
        }
        chips[player.id] = (chips[player.id] ?? 0) + hand.bet + Math.floor(hand.bet * 1.5)
        return { ...hand, outcome: 'blackjack' }
      }
      if (dealerBJ) {
        return { ...hand, outcome: 'lose' }
      }
      if (dealerTotal > 21 || total > dealerTotal) {
        chips[player.id] = (chips[player.id] ?? 0) + hand.bet * 2
        return { ...hand, outcome: 'win' }
      }
      if (total === dealerTotal) {
        chips[player.id] = (chips[player.id] ?? 0) + hand.bet
        return { ...hand, outcome: 'push' }
      }
      return { ...hand, outcome: 'lose' }
    })
    settledHands[player.id] = list
  }

  const finalRound = state.round >= state.totalRounds
  const ranked = [...state.players].sort((a, b) => (chips[b.id] ?? 0) - (chips[a.id] ?? 0))
  const topPlayer = ranked[0]!
  const topChips = chips[topPlayer.id] ?? 0
  const tiedTop = ranked.filter((p) => (chips[p.id] ?? 0) === topChips)

  return {
    ...state,
    deck,
    dealerHand,
    chips,
    hands: settledHands,
    stage: 'round-ended',
    phase: finalRound ? 'finished' : 'playing',
    winnerId: finalRound && tiedTop.length === 1 ? topPlayer.id : null,
    turnDeadline: null,
    notice: dealerTotal > 21
      ? `Dealer busts with ${dealerTotal}! Round ${state.round} settled.`
      : `Dealer stands on ${dealerTotal}. Round ${state.round} settled.`,
  }
}

export const make21Module: GameModule<Make21State> = {
  id: 'make-21',
  name: 'Make 21',
  minPlayers: 2,
  maxPlayers: 6,
  hasPrivateState: true,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): Make21State {
    if (players.length < 2 || players.length > 6) {
      throw new Error('Make 21 requires 2 to 6 players.')
    }
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 1 || rawRounds === 3 || rawRounds === 5 || rawRounds === 10 ? rawRounds : 5
    const turnDurationMs = parseTurnMs(settings)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'betting',
      players: players.map((p) => ({ ...p })),
      totalRounds,
      round: 1,
      turnDurationMs,
      turnDeadline: turnDurationMs ? now + turnDurationMs : null,
      deck: shuffledShoe(),
      dealerHand: [],
      chips: Object.fromEntries(players.map((p) => [p.id, 1000])),
      hands: Object.fromEntries(players.map((p) => [p.id, []])),
      betsPlaced: Object.fromEntries(players.map((p) => [p.id, false])),
      activePlayerIndex: 0,
      activeHandIndex: 0,
      winnerId: null,
      walkover: false,
      notice: 'Place your play-money bet (10–200 chips) to deal Round 1.',
    }
  },

  dispatch(state: Make21State, actorId: string, rawAction: unknown, now: number): DispatchOutcome<Make21State> {
    if (state.phase !== 'playing') {
      return { state, status: 'rejected', reason: 'The match has finished.' }
    }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }

    if (rawAction.type === 'next-round') {
      if (!state.players.some((p) => p.id === actorId)) {
        return { state, status: 'rejected', reason: 'You are not in this match.' }
      }
      if (state.stage !== 'round-ended') {
        return { state, status: 'rejected', reason: 'The current round is not finished yet.' }
      }
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: state.round + 1,
          stage: 'betting',
          dealerHand: [],
          hands: Object.fromEntries(state.players.map((p) => [p.id, []])),
          betsPlaced: Object.fromEntries(state.players.map((p) => [p.id, false])),
          activePlayerIndex: 0,
          activeHandIndex: 0,
          turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
          notice: `Round ${state.round + 1} of ${state.totalRounds}: place your play-money bet.`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (state.stage === 'betting') {
      if (rawAction.type !== 'bet') {
        return { state, status: 'rejected', reason: 'Place your bet first.' }
      }
      const player = state.players.find((p) => p.id === actorId)
      if (!player) return { state, status: 'rejected', reason: 'You are not in this match.' }
      if (state.betsPlaced[actorId]) {
        return { state, status: 'rejected', reason: 'You already placed a bet this round.' }
      }
      const stack = state.chips[actorId] ?? 0
      const requested = typeof rawAction.amount === 'number' && Number.isInteger(rawAction.amount)
        ? rawAction.amount
        : 50
      const bet = stack > 0 ? Math.min(stack, Math.max(10, Math.min(200, requested))) : 0
      const chips = { ...state.chips, [actorId]: stack - bet }
      const betsPlaced = { ...state.betsPlaced, [actorId]: true }
      const hands = {
        ...state.hands,
        [actorId]: [{ cards: [], bet, status: 'playing' as HandStatus }],
      }
      const allBet = state.players.every((p) => betsPlaced[p.id])
      if (!allBet) {
        return {
          state: {
            ...state,
            version: state.version + 1,
            chips,
            betsPlaced,
            hands,
            notice: `${player.name} bet ${bet} chips.`,
          },
          status: 'accepted',
          reason: null,
        }
      }

      // Deal 2 cards each + 2 to dealer
      let deck = state.deck.length < 20 ? shuffledShoe() : [...state.deck]
      const dealtHands: Record<string, PlayerHand[]> = {}
      for (const p of state.players) {
        const c1 = drawCard(deck); deck = c1.deck
        const c2 = drawCard(deck); deck = c2.deck
        const cards = [c1.card, c2.card]
        const betAmt = hands[p.id]?.[0]?.bet ?? 0
        const status: HandStatus = betAmt === 0 ? 'stand' : isNaturalBlackjack(cards) ? 'blackjack' : 'playing'
        dealtHands[p.id] = [{ cards, bet: betAmt, status }]
      }
      const d1 = drawCard(deck); deck = d1.deck
      const d2 = drawCard(deck); deck = d2.deck
      const next: Make21State = {
        ...state,
        version: state.version + 1,
        deck,
        chips,
        betsPlaced,
        hands: dealtHands,
        dealerHand: [d1.card, d2.card],
        stage: 'acting',
        activePlayerIndex: 0,
        activeHandIndex: 0,
        notice: 'Cards dealt! Dealer stands on all 17s.',
      }
      return { state: advanceToNextActive(next, now), status: 'accepted', reason: null }
    }

    if (state.stage !== 'acting') {
      return { state, status: 'rejected', reason: 'Wait for the next round to start.' }
    }

    const activePlayer = state.players[state.activePlayerIndex]
    if (!activePlayer || activePlayer.id !== actorId) {
      return { state, status: 'rejected', reason: 'It is not your turn.' }
    }
    const pHands = [...(state.hands[actorId] ?? [])]
    const hand = pHands[state.activeHandIndex]
    if (!hand || hand.status !== 'playing') {
      return { state, status: 'rejected', reason: 'This hand is already finished.' }
    }

    let deck = state.deck
    const chips = { ...state.chips }
    let notice: string | null = null

    if (rawAction.type === 'hit') {
      const drawn = drawCard(deck); deck = drawn.deck
      const cards = [...hand.cards, drawn.card]
      const total = handTotal(cards)
      const status: HandStatus = total > 21 ? 'bust' : total === 21 ? 'stand' : 'playing'
      pHands[state.activeHandIndex] = { ...hand, cards, status }
      notice = `${activePlayer.name} hits${total > 21 ? ' and busts!' : '.'}`
    } else if (rawAction.type === 'stand') {
      pHands[state.activeHandIndex] = { ...hand, status: 'stand' }
      notice = `${activePlayer.name} stands.`
    } else if (rawAction.type === 'double') {
      if (!canDoubleDown(hand, chips[actorId] ?? 0)) {
        return { state, status: 'rejected', reason: 'Double Down is not available for this hand.' }
      }
      chips[actorId] = (chips[actorId] ?? 0) - hand.bet
      const drawn = drawCard(deck); deck = drawn.deck
      const cards = [...hand.cards, drawn.card]
      const total = handTotal(cards)
      pHands[state.activeHandIndex] = {
        ...hand,
        cards,
        bet: hand.bet * 2,
        status: total > 21 ? 'bust' : 'stand',
      }
      notice = `${activePlayer.name} doubles down!`
    } else if (rawAction.type === 'split') {
      if (!canSplitHand(hand, chips[actorId] ?? 0)) {
        return { state, status: 'rejected', reason: 'Split requires a matching pair and enough chips.' }
      }
      chips[actorId] = (chips[actorId] ?? 0) - hand.bet
      const c1 = drawCard(deck); deck = c1.deck
      const c2 = drawCard(deck); deck = c2.deck
      pHands.splice(
        state.activeHandIndex,
        1,
        { cards: [hand.cards[0]!, c1.card], bet: hand.bet, status: 'playing' },
        { cards: [hand.cards[1]!, c2.card], bet: hand.bet, status: 'playing' },
      )
      notice = `${activePlayer.name} splits their pair!`
    } else {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }

    const updated: Make21State = {
      ...state,
      version: state.version + 1,
      deck,
      chips,
      hands: { ...state.hands, [actorId]: pHands },
      notice,
    }
    return { state: advanceToNextActive(updated, now), status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    if (state.stage === 'betting') {
      let next = state
      for (const p of state.players) {
        if (!next.betsPlaced[p.id]) {
          next = make21Module.dispatch(next, p.id, { type: 'bet', amount: 50 }, now).state
        }
      }
      return { state: next, changed: true }
    }
    if (state.stage === 'acting') {
      const p = state.players[state.activePlayerIndex]
      if (p) {
        return { state: make21Module.dispatch(state, p.id, { type: 'stand' }, now).state, changed: true }
      }
    }
    return { state, changed: false }
  },

  skipAway(state, playerId, now) {
    if (state.phase !== 'playing') return null
    const betting = state.stage === 'betting' && state.betsPlaced[playerId] === false
    const acting = state.stage === 'acting' && state.players[state.activePlayerIndex]?.id === playerId
    if (!betting && !acting) return null
    return make21Module.dispatch(state, playerId, betting ? { type: 'bet', amount: 50 } : { type: 'stand' }, now).state
  },

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    const renameKey = <T,>(rec: Record<string, T>) => {
      const copy = { ...rec }
      if (previousId !== nextId && previousId in copy) {
        copy[nextId] = copy[previousId]!
        delete copy[previousId]
      }
      return copy
    }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      chips: renameKey(state.chips),
      hands: renameKey(state.hands),
      betsPlaced: renameKey(state.betsPlaced),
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

  getPlacements(state: Make21State): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.chips[b.id] ?? 0) - (state.chips[a.id] ?? 0))
    return sorted.map((p) => {
      const myChips = state.chips[p.id] ?? 0
      const rank = 1 + sorted.filter((other) => (state.chips[other.id] ?? 0) > myChips).length
      return {
        playerId: p.id,
        placement: rank,
        disqualified: false,
        points: myChips,
      }
    })
  },

  publicSnapshot(state: Make21State): GenericPublicState {
    const revealAll = state.stage === 'round-ended'
    const visibleDealer = revealAll
      ? state.dealerHand
      : state.dealerHand.length > 0
        ? [state.dealerHand[0]]
        : []
    return {
      gameKey: 'make-21',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        stage: state.stage,
        round: state.round,
        totalRounds: state.totalRounds,
        dealerVisible: visibleDealer,
        dealerHiddenCount: revealAll ? 0 : Math.max(0, state.dealerHand.length - 1),
        dealerTotal: revealAll ? handTotal(state.dealerHand) : null,
        chips: state.chips,
        betsPlaced: state.betsPlaced,
        activePlayerIndex: state.activePlayerIndex,
        activeHandIndex: state.activeHandIndex,
        notice: state.notice,
        summary: state.players.map((p) => {
          const list = state.hands[p.id] ?? []
          return {
            playerId: p.id,
            handCount: list.length,
            totalBet: list.reduce((sum, h) => sum + h.bet, 0),
            statuses: list.map((h) => h.status),
            revealedHands: revealAll ? list.map((h) => ({
              cards: h.cards,
              total: handTotal(h.cards),
              bet: h.bet,
              outcome: h.outcome,
            })) : null,
          }
        }),
      },
    }
  },

  privateSnapshot(state: Make21State, playerId: string): GenericPrivateState | null {
    const hands = state.hands[playerId] ?? []
    const chips = state.chips[playerId] ?? 0
    return {
      gameKey: 'make-21',
      gameId: state.gameId,
      version: state.version,
      data: {
        chips,
        hands: hands.map((h) => ({
          ...h,
          total: handTotal(h.cards),
          canDouble: canDoubleDown(h, chips),
          canSplit: canSplitHand(h, chips),
        })),
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => raw as GenericPrivateState | null,
}
