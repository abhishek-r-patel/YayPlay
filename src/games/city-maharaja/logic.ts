import { isRecord, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { CITY_SPACES, TRANSPORT_INDEXES, setSpaces } from './board'

type Stage = 'roll' | 'jam' | 'buy' | 'action' | 'debt' | 'trade' | 'finished'
export type CardMix = 'friendly' | 'risky'

export type CityTrade = {
  id: string
  from: number
  to: number
  givePlaces: number[]
  getPlaces: number[]
  giveMoney: number
  getMoney: number
  deadline: number
  version: number
}

type Debt = { amount: number; creditor: number | null }
type CardEffect =
  | { type: 'bank'; amount: number }
  | { type: 'all-pay'; amount: number }
  | { type: 'all-gain'; amount: number }
  | { type: 'per-building'; amount: number }
  | { type: 'move'; to: number }
  | { type: 'transport' }
  | { type: 'jam' }

export type KhabarCard = { text: string; effect: CardEffect }

const KHABAR_COMMON: readonly KhabarCard[] = [
  { text: 'Wedding-season orders bring ₹10,000', effect: { type: 'bank', amount: 10000 } },
  { text: 'A film crew rents your place for ₹9,000', effect: { type: 'bank', amount: 9000 } },
  { text: 'Mango harvest earns ₹8,000', effect: { type: 'bank', amount: 8000 } },
  { text: 'Your food stall goes viral: ₹7,000', effect: { type: 'bank', amount: 7000 } },
  { text: 'Festival sale earns ₹6,000', effect: { type: 'bank', amount: 6000 } },
  { text: 'It is your birthday: ₹1,000 from each player', effect: { type: 'all-gain', amount: 1000 } },
  { text: 'Cousin’s wedding gift costs ₹10,000', effect: { type: 'bank', amount: -10000 } },
  { text: 'A generator for the power cut costs ₹5,000', effect: { type: 'bank', amount: -5000 } },
  { text: 'The scooter breaks down: pay ₹3,000', effect: { type: 'bank', amount: -3000 } },
  { text: 'Monsoon repairs cost ₹2,500 per building', effect: { type: 'per-building', amount: -2500 } },
  { text: 'Chai party: give each player ₹1,000', effect: { type: 'all-pay', amount: 1000 } },
  { text: 'Long weekend in Goa', effect: { type: 'move', to: 16 } },
  { text: 'Catch the next transport', effect: { type: 'transport' } },
  { text: 'Stuck in Monsoon Jam', effect: { type: 'jam' } },
]

const FRIENDLY_CARDS: readonly KhabarCard[] = [
  { text: 'Gully cricket win earns ₹5,000', effect: { type: 'bank', amount: 5000 } },
  { text: 'Clever jugaad saves ₹4,000', effect: { type: 'bank', amount: 4000 } },
]

const RISKY_CARDS: readonly KhabarCard[] = [
  { text: 'A cricket ball breaks a neighbour’s window: ₹6,000', effect: { type: 'bank', amount: -6000 } },
  { text: 'Your phone falls in the water: pay ₹4,000', effect: { type: 'bank', amount: -4000 } },
]

export type CityState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  stage: Stage
  current: number
  turn: number
  round: number
  rounds: number
  turnMs: number | null
  cardMix: CardMix
  cards: KhabarCard[]
  positions: number[]
  money: number[]
  owners: (number | null)[]
  buildings: number[]
  bankrupt: boolean[]
  outOrder: number[]
  jammed: boolean[]
  roundSeatsLeft: number[]
  dice: [number, number] | null
  debt: Debt | null
  trade: CityTrade | null
  offersUsed: number
  deadline: number | null
  winnerId: string | null
  notice: string
  lastCard: string | null
}

function randomIndex(max: number): number {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return Math.floor((values[0]! / 0x1_0000_0000) * max)
}

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

export function khabarDeck(mix: CardMix): KhabarCard[] {
  return shuffled([...KHABAR_COMMON, ...(mix === 'friendly' ? FRIENDLY_CARDS : RISKY_CARDS)])
}

function ownsSet(state: Pick<CityState, 'owners'>, seat: number, set: string): boolean {
  return setSpaces(set).every((index) => state.owners[index] === seat)
}

export function rentFor(state: Pick<CityState, 'owners' | 'buildings'>, index: number): number {
  const space = CITY_SPACES[index]!
  if (space.kind === 'transport') {
    const count = TRANSPORT_INDEXES.filter((place) => state.owners[place] === state.owners[index]).length
    return [0, 3000, 6000, 12000, 20000][count] ?? 0
  }
  if (space.kind !== 'city' || !space.price || !space.set) return 0
  const full = ownsSet(state, state.owners[index]!, space.set)
  const level = state.buildings[index] ?? 0
  const rate = level === 3 ? 1.5 : level === 2 ? 0.9 : level === 1 ? 0.4 : full ? 0.16 : 0.08
  return Math.round(space.price * rate)
}

function ownedPlaces(state: CityState, seat: number): number[] {
  return state.owners.flatMap((owner, index) => owner === seat ? [index] : [])
}

export function wealthFor(state: Pick<CityState, 'money' | 'owners' | 'buildings'>, seat: number): number {
  return state.money[seat]! + CITY_SPACES.reduce((total, space, index) => {
    if (state.owners[index] !== seat) return total
    return total + (space.price ?? 0) + (space.kind === 'city' ? (space.price! / 2) * state.buildings[index]! : 0)
  }, 0)
}

function alive(state: CityState): number[] {
  return state.players.flatMap((_, index) => state.bankrupt[index] ? [] : [index])
}

function finish(state: CityState, notice: string): CityState {
  const scores = state.players.map((_, index) => state.bankrupt[index] ? -1 : wealthFor(state, index))
  const best = Math.max(...scores)
  const leaders = state.players.flatMap((player, index) => scores[index] === best ? [player.id] : [])
  return {
    ...state,
    version: state.version + 1,
    phase: 'finished',
    stage: 'finished',
    deadline: null,
    debt: null,
    trade: null,
    winnerId: leaders.length === 1 ? leaders[0]! : null,
    notice,
  }
}

function startTurn(state: CityState, current: number, now: number, notice?: string): CityState {
  const round = state.round
  const next = {
    ...state,
    version: state.version + 1,
    current,
    turn: state.turn + 1,
    stage: state.jammed[current] ? 'jam' as const : 'roll' as const,
    dice: null,
    debt: null,
    trade: null,
    offersUsed: 0,
    deadline: state.turnMs ? now + state.turnMs : null,
    lastCard: null,
    notice: notice ?? `${state.players[current]!.name}’s turn. Roll the dice.`,
    round,
  }
  return next
}

function nextTurn(state: CityState, now: number): CityState {
  const remaining = alive(state)
  if (remaining.length <= 1) return finish(state, `${remaining[0] === undefined ? 'Everyone' : state.players[remaining[0]!]!.name} is the last Maharaja standing!`)
  let next = state.current
  do next = (next + 1) % state.players.length
  while (state.bankrupt[next])
  const roundSeatsLeft = state.roundSeatsLeft.filter((seat) => seat !== state.current && !state.bankrupt[seat])
  const completedRound = roundSeatsLeft.length === 0
  const round = state.round + (completedRound ? 1 : 0)
  if (round > state.rounds) return finish({ ...state, round: state.rounds }, `After ${state.rounds} rounds, the richest player is crowned City Maharaja!`)
  return startTurn({ ...state, round, roundSeatsLeft: completedRound ? remaining : roundSeatsLeft }, next, now)
}

function beginDebt(state: CityState, amount: number, creditor: number | null, now: number): CityState {
  if (amount <= 0) return state
  if (state.money[state.current]! >= amount) {
    const money = [...state.money]
    money[state.current] = money[state.current]! - amount
    if (creditor !== null) money[creditor] = money[creditor]! + amount
    return { ...state, money }
  }
  return { ...state, stage: 'debt', debt: { amount, creditor }, deadline: now + 60_000 }
}

function payDebt(state: CityState, now: number): CityState {
  if (!state.debt) return state
  const seat = state.current
  const { amount, creditor } = state.debt
  if (state.money[seat]! < amount) return state
  const money = [...state.money]
  money[seat] = money[seat]! - amount
  if (creditor !== null) money[creditor] = money[creditor]! + amount
  const next = { ...state, version: state.version + 1, money, debt: null, stage: 'action' as const, deadline: state.turnMs ? now + state.turnMs : null }
  return next
}

function moveTo(state: CityState, destination: number, rollMove: boolean, now: number): CityState {
  const old = state.positions[state.current]!
  if (rollMove && destination < old) {
    const money = [...state.money]
    money[state.current] = money[state.current]! + 15000
    state = { ...state, money }
  }
  state = { ...state, positions: state.positions.map((position, index) => index === state.current ? destination : position) }
  const space = CITY_SPACES[destination]!
  const owner = state.owners[destination]

  if (space.kind === 'start' || space.id === 'chai-break') return { ...state, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: `${space.name}. Take a breath, then plan your move.` }
  if (space.id === 'mela') {
    const money = [...state.money]
    money[state.current] = money[state.current]! + 5000
    return { ...state, money, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: 'Mela joy: collect ₹5,000.' }
  }
  if (space.id === 'monsoon-jam') {
    const jammed = state.jammed.map((value, index) => index === state.current ? true : value)
    return { ...state, jammed, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: 'Monsoon Jam: next turn, wait or pay ₹5,000 to move.' }
  }
  if (space.kind === 'fee') {
    const debt = beginDebt(state, space.fee!, null, now)
    return debt.stage === 'debt'
      ? { ...debt, notice: `${space.name}: ₹${space.fee!.toLocaleString('en-IN')} due.` }
      : { ...debt, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: `${space.name}: paid ₹${space.fee!.toLocaleString('en-IN')}.` }
  }
  if (space.kind === 'city' || space.kind === 'transport') {
    if (owner == null) return { ...state, stage: 'buy', deadline: state.turnMs ? now + 30_000 : null, notice: `${space.name} is for sale for ₹${space.price!.toLocaleString('en-IN')}.` }
    if (owner === state.current) return { ...state, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: `Home at ${space.name}.` }
    const rent = rentFor(state, destination)
    const debt = beginDebt(state, rent, owner ?? null, now)
    return debt.stage === 'debt'
      ? { ...debt, notice: `Rent for ${space.name}: ₹${rent.toLocaleString('en-IN')}.` }
      : { ...debt, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: `${state.players[state.current]!.name} paid ₹${rent.toLocaleString('en-IN')} rent to ${state.players[owner]!.name}.` }
  }
  if (space.kind === 'card') return applyCard(state, now)
  return { ...state, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null }
}

function applyCard(state: CityState, now: number): CityState {
  const deck = state.cards.length > 0 ? state.cards : khabarDeck(state.cardMix)
  const card = deck[0]!
  let next: CityState = { ...state, cards: deck.slice(1), lastCard: card.text, notice: card.text }
  const effect = card.effect
  if (effect.type === 'bank') {
    next = beginDebt(next, Math.max(0, -effect.amount), null, now)
  }
  if (effect.type === 'bank' && effect.amount > 0) {
    const money = [...next.money]
    money[state.current] = money[state.current]! + effect.amount
    next = { ...next, money }
  }
  if (effect.type === 'all-gain') {
    const money = [...next.money]
    next.players.forEach((_, seat) => {
      if (seat === state.current || next.bankrupt[seat]) return
      const paid = Math.min(effect.amount, money[seat]!)
      money[seat] = money[seat]! - paid
      money[state.current] = money[state.current]! + paid
    })
    next = { ...next, money }
  }
  if (effect.type === 'all-pay') {
    const money = [...next.money]
    for (let seat = 0; seat < money.length; seat++) {
      if (seat === state.current || next.bankrupt[seat]) continue
      const paid = Math.min(effect.amount, money[state.current]!)
      money[state.current] = money[state.current]! - paid
      money[seat] = money[seat]! + paid
    }
    next = { ...next, money }
  }
  if (effect.type === 'per-building') {
    const ownedBuildings = next.buildings.reduce((sum, count, index) => sum + (next.owners[index] === state.current ? count : 0), 0)
    next = beginDebt(next, ownedBuildings * -effect.amount, null, now)
  }
  if (effect.type === 'move') return moveTo(next, effect.to, true, now)
  if (effect.type === 'transport') {
    const destination = [...TRANSPORT_INDEXES].sort((a, b) => {
      const aAhead = (a - state.positions[state.current]! + CITY_SPACES.length) % CITY_SPACES.length || CITY_SPACES.length
      const bAhead = (b - state.positions[state.current]! + CITY_SPACES.length) % CITY_SPACES.length || CITY_SPACES.length
      return aAhead - bAhead
    })[0]!
    return moveTo(next, destination, true, now)
  }
  if (effect.type === 'jam') {
    return moveTo(next, 7, true, now)
  }
  if (next.stage !== 'debt') next = { ...next, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null }
  return next
}

function roll(state: CityState, now: number): CityState {
  const dice: [number, number] = [randomIndex(6) + 1, randomIndex(6) + 1]
  const destination = (state.positions[state.current]! + dice[0] + dice[1]) % CITY_SPACES.length
  return moveTo({ ...state, dice, version: state.version + 1, turn: state.turn + 1 }, destination, true, now)
}

function canSellPlace(state: CityState, seat: number, index: number): boolean {
  const space = CITY_SPACES[index]!
  if (state.owners[index] !== seat) return false
  return !space.set || setSpaces(space.set).every((place) => state.buildings[place] === 0)
}

function canSellBuilding(state: CityState, seat: number, index: number): boolean {
  const space = CITY_SPACES[index]!
  const set = space.set
  if (state.owners[index] !== seat || space.kind !== 'city' || !set || state.buildings[index] === 0) return false
  const places = setSpaces(set)
  const levels = places.map((place) => state.buildings[place]!)
  const proposed = state.buildings[index]! - 1
  const next = levels.map((level, i) => places[i] === index ? proposed : level)
  return Math.max(...next) - Math.min(...next) <= 1
}

function canBuild(state: CityState, seat: number, index: number): boolean {
  const space = CITY_SPACES[index]!
  if (state.current !== seat || state.owners[index] !== seat || space.kind !== 'city' || !space.set || !ownsSet(state, seat, space.set)) return false
  if ((state.buildings[index] ?? 0) >= 3 || state.money[seat]! < space.price! / 2) return false
  const proposed = (state.buildings[index] ?? 0) + 1
  return setSpaces(space.set).every((place) => Math.abs(proposed - (place === index ? proposed : state.buildings[place]!)) <= 1)
}

function sellBuilding(state: CityState, seat: number, index: number): CityState {
  const money = [...state.money]
  const buildings = [...state.buildings]
  money[seat] = money[seat]! + Math.floor(CITY_SPACES[index]!.price! / 4)
  buildings[index] = buildings[index]! - 1
  return { ...state, money, buildings }
}

function liquidate(state: CityState, now: number): CityState {
  const seat = state.current
  let next = state
  while (next.debt && next.money[seat]! < next.debt.amount) {
    const building = ownedPlaces(next, seat).find((index) => canSellBuilding(next, seat, index))
    if (building !== undefined) {
      next = sellBuilding(next, seat, building)
      continue
    }
    const sale = ownedPlaces(next, seat).sort((a, b) => CITY_SPACES[a]!.price! - CITY_SPACES[b]!.price!)[0]
    if (sale === undefined) break
    const money = [...next.money]
    const owners = [...next.owners]
    money[seat] = money[seat]! + Math.floor(CITY_SPACES[sale]!.price! / 2)
    owners[sale] = null
    next = { ...next, money, owners, notice: `${next.players[seat]!.name} sold ${CITY_SPACES[sale]!.name}.` }
  }
  if (next.debt && next.money[seat]! >= next.debt.amount) return payDebt(next, now)
  if (!next.debt) return next
  const money = [...next.money]
  const amount = money[seat]!
  if (next.debt.creditor !== null) money[next.debt.creditor] = money[next.debt.creditor]! + amount
  money[seat] = 0
  const owners = next.owners.map((owner) => owner === seat ? null : owner)
  const buildings = next.buildings.map((count, index) => owners[index] === null ? 0 : count)
  const bankrupt = next.bankrupt.map((out, index) => index === seat ? true : out)
  return nextTurn({ ...next, money, owners, buildings, bankrupt, outOrder: [...next.outOrder, seat], debt: null }, now)
}

function tradePlacesValid(state: CityState, seat: number, places: number[]): boolean {
  return places.length <= 3 && new Set(places).size === places.length && places.every((index) => {
    const space = CITY_SPACES[index]
    return Number.isInteger(index) && !!space && state.owners[index] === seat &&
      (!space.set || setSpaces(space.set).every((place) => state.buildings[place] === 0))
  })
}

function offerTrade(state: CityState, action: Record<string, unknown>, now: number): DispatchOutcome<CityState> {
  const reject = (reason: string): DispatchOutcome<CityState> => ({ state, status: 'rejected', reason })
  if (state.offersUsed >= 2) return reject('Only two trade offers each turn.')
  if (typeof action.targetId !== 'string' || !Array.isArray(action.givePlaces) || !Array.isArray(action.getPlaces)) return reject('Choose a trade.')
  const to = state.players.findIndex((player) => player.id === action.targetId)
  if (to < 0 || to === state.current || state.bankrupt[to]) return reject('Choose another active player.')
  const givePlaces = action.givePlaces.filter((value): value is number => typeof value === 'number')
  const getPlaces = action.getPlaces.filter((value): value is number => typeof value === 'number')
  const giveMoney = typeof action.giveMoney === 'number' && Number.isInteger(action.giveMoney) ? action.giveMoney : -1
  const getMoney = typeof action.getMoney === 'number' && Number.isInteger(action.getMoney) ? action.getMoney : -1
  if (giveMoney < 0 || getMoney < 0 || giveMoney > state.money[state.current]! || getMoney > state.money[to]! ||
    !tradePlacesValid(state, state.current, givePlaces) || !tradePlacesValid(state, to, getPlaces) ||
    (givePlaces.length === 0 && getMoney === 0) && (getPlaces.length === 0 && giveMoney === 0)) return reject('That trade cannot be made.')
  return {
    state: {
      ...state,
      version: state.version + 1,
      stage: 'trade',
      trade: { id: `${state.gameId}:${state.turn}:${state.offersUsed + 1}`, from: state.current, to, givePlaces, getPlaces, giveMoney, getMoney, deadline: now + 30_000, version: state.turn },
      offersUsed: state.offersUsed + 1,
      deadline: now + 30_000,
      notice: `${state.players[to]!.name}, decide on the trade.`,
    },
    status: 'accepted',
    reason: null,
  }
}

function resolveTrade(state: CityState, accepted: boolean, now: number): CityState {
  const trade = state.trade!
  const owners = [...state.owners]
  const money = [...state.money]
  if (accepted && tradePlacesValid(state, trade.from, trade.givePlaces) && tradePlacesValid(state, trade.to, trade.getPlaces) &&
    money[trade.from]! >= trade.giveMoney && money[trade.to]! >= trade.getMoney) {
    trade.givePlaces.forEach((index) => { owners[index] = trade.to })
    trade.getPlaces.forEach((index) => { owners[index] = trade.from })
    money[trade.from] = money[trade.from]! - trade.giveMoney + trade.getMoney
    money[trade.to] = money[trade.to]! - trade.getMoney + trade.giveMoney
  }
  return {
    ...state,
    version: state.version + 1,
    stage: 'action',
    owners,
    money,
    current: trade.from,
    trade: null,
    deadline: state.turnMs ? now + state.turnMs : null,
    notice: accepted ? 'Trade accepted.' : 'Trade declined.',
  }
}

export const cityMaharajaModule: GameModule<CityState> = {
  id: 'city-maharaja',
  name: 'City Maharaja',
  minPlayers: 2,
  maxPlayers: 6,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): CityState {
    if (players.length < 2 || players.length > 6) throw new Error('City Maharaja requires 2 to 6 players.')
    const chosenRounds = Number(settings.rounds)
    const first = randomIndex(players.length)
    return startTurn({
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((player) => ({ ...player })),
      stage: 'roll',
      current: first,
      turn: 0,
      round: 1,
      rounds: [12, 20, 30].includes(chosenRounds) ? chosenRounds : 20,
      turnMs: parseTurnMs(settings),
      cardMix: settings.cardMix === 'risky' ? 'risky' : 'friendly',
      cards: khabarDeck(settings.cardMix === 'risky' ? 'risky' : 'friendly'),
      positions: players.map(() => 0),
      money: players.map(() => 120000),
      owners: CITY_SPACES.map(() => null),
      buildings: CITY_SPACES.map(() => 0),
      bankrupt: players.map(() => false),
      outOrder: [],
      jammed: players.map(() => false),
      roundSeatsLeft: players.map((_, index) => index),
      dice: null,
      debt: null,
      trade: null,
      offersUsed: 0,
      deadline: null,
      winnerId: null,
      notice: '',
      lastCard: null,
    }, first, now, `${players[first]!.name} starts the journey.`)
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<CityState> {
    const reject = (reason: string): DispatchOutcome<CityState> => ({ state, status: 'rejected', reason })
    if (state.phase !== 'playing' || !isRecord(rawAction) || rawAction.turn !== state.turn) return reject('That turn has passed.')
    const actor = state.players.findIndex((player) => player.id === actorId)
    if (actor < 0) return reject('You are not at this table.')
    const expects = state.stage === 'trade' ? state.trade!.to : state.current
    if (actor !== expects) return reject('Not your turn.')

    if (state.stage === 'jam' && (rawAction.type === 'miss' || rawAction.type === 'pay-jam')) {
      const jammed = [...state.jammed]
      jammed[state.current] = false
      if (rawAction.type === 'miss') return { state: nextTurn({ ...state, jammed, version: state.version + 1 }, now), status: 'accepted', reason: null }
      const money = [...state.money]
      if (money[state.current]! < 5000) return { state: nextTurn({ ...state, jammed, version: state.version + 1 }, now), status: 'accepted', reason: null }
      money[state.current] = money[state.current]! - 5000
      return { state: startTurn({ ...state, money, jammed, turn: state.turn + 1 }, state.current, now, '₹5,000 paid. Roll!'), status: 'accepted', reason: null }
    }
    if (state.stage === 'roll' && rawAction.type === 'roll') return { state: roll(state, now), status: 'accepted', reason: null }
    if (state.stage === 'buy' && (rawAction.type === 'buy' || rawAction.type === 'decline')) {
      const index = state.positions[state.current]!
      const space = CITY_SPACES[index]!
      if (rawAction.type === 'buy') {
        if (state.owners[index] !== null || state.money[state.current]! < space.price!) return reject('That place is no longer for sale, or you do not have enough money.')
        const owners = [...state.owners]
        const money = [...state.money]
        owners[index] = state.current
        money[state.current] = money[state.current]! - space.price!
        return {
          state: { ...state, version: state.version + 1, owners, money, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: `${space.name} is yours.` },
          status: 'accepted', reason: null,
        }
      }
      return { state: { ...state, version: state.version + 1, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: `${space.name} stays for sale.` }, status: 'accepted', reason: null }
    }
    if (state.stage === 'action' && rawAction.type === 'build' && typeof rawAction.place === 'number') {
      const index = rawAction.place
      if (!canBuild(state, state.current, index)) return reject('You cannot build there yet.')
      const buildings = [...state.buildings]
      const money = [...state.money]
      buildings[index] = buildings[index]! + 1
      money[state.current] = money[state.current]! - CITY_SPACES[index]!.price! / 2
      return { state: { ...state, version: state.version + 1, buildings, money, notice: `${CITY_SPACES[index]!.name} gained a building.` }, status: 'accepted', reason: null }
    }
    if ((state.stage === 'action' || state.stage === 'debt') && rawAction.type === 'sell-building' && typeof rawAction.place === 'number') {
      if (!canSellBuilding(state, state.current, rawAction.place)) return reject('That building cannot be sold.')
      return { state: payDebt({ ...sellBuilding(state, state.current, rawAction.place), version: state.version + 1 }, now), status: 'accepted', reason: null }
    }
    if ((state.stage === 'action' || state.stage === 'debt') && rawAction.type === 'sell-place' && typeof rawAction.place === 'number') {
      if (!canSellPlace(state, state.current, rawAction.place)) return reject('Sell the set’s buildings first.')
      const money = [...state.money]
      const owners = [...state.owners]
      money[state.current] = money[state.current]! + Math.floor(CITY_SPACES[rawAction.place]!.price! / 2)
      owners[rawAction.place] = null
      return { state: payDebt({ ...state, money, owners, version: state.version + 1 }, now), status: 'accepted', reason: null }
    }
    if (state.stage === 'debt' && rawAction.type === 'liquidate') return { state: liquidate(state, now), status: 'accepted', reason: null }
    if (state.stage === 'action' && rawAction.type === 'trade') return offerTrade(state, rawAction, now)
    if (state.stage === 'trade' && (rawAction.type === 'accept' || rawAction.type === 'decline')) {
      if (rawAction.offerId !== state.trade!.id) return reject('That offer has already changed. Refresh the trade.')
      return { state: resolveTrade(state, rawAction.type === 'accept', now), status: 'accepted', reason: null }
    }
    if (state.stage === 'action' && rawAction.type === 'end-turn') return { state: nextTurn(state, now), status: 'accepted', reason: null }
    return reject('That action is not available now.')
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.deadline === null || now < state.deadline) return { state, changed: false }
    if (state.stage === 'roll') return { state: roll(state, now), changed: true }
    if (state.stage === 'jam') return { state: nextTurn({ ...state, jammed: state.jammed.map((value, index) => index === state.current ? false : value) }, now), changed: true }
    if (state.stage === 'buy' || state.stage === 'action') return { state: state.stage === 'buy'
      ? { ...state, version: state.version + 1, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: 'Purchase declined. The place stays for sale.' }
      : nextTurn(state, now), changed: true }
    if (state.stage === 'debt') return { state: liquidate(state, now), changed: true }
    if (state.stage === 'trade') return { state: resolveTrade(state, false, now), changed: true }
    return { state, changed: false }
  },

  skipAway(state, playerId, now) {
    if (state.phase !== 'playing') return null
    const actor = state.players.findIndex((player) => player.id === playerId)
    const active = state.stage === 'trade' ? state.trade!.to : state.current
    if (actor !== active) return null
    if (state.stage === 'trade') return resolveTrade(state, false, now)
    if (state.stage === 'debt') return liquidate(state, now)
    if (state.stage === 'roll') return roll(state, now)
    if (state.stage === 'jam') return nextTurn({ ...state, jammed: state.jammed.map((value, index) => index === actor ? false : value) }, now)
    if (state.stage === 'buy') return { ...state, version: state.version + 1, stage: 'action', deadline: state.turnMs ? now + state.turnMs : null, notice: 'Purchase skipped.' }
    return nextTurn(state, now)
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((player) => player.id === playerId ? { ...player, connected } : player) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((player) => player.id === previousId ? { ...player, id: nextId } : player),
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (state) => state.version,
  getGameId: (state) => state.gameId,
  getPhase: (state) => state.phase,
  getPlayers: (state) => state.players,
  getWinnerId: (state) => state.winnerId,
  isWalkover: () => false,
  getTurnDeadline: (state) => state.deadline,
  getPlacements(state): GamePlacement[] {
    const outRank = (seat: number) => state.outOrder.includes(seat) ? state.outOrder.length - state.outOrder.indexOf(seat) : 0
    const order = state.players.map((_, seat) => seat).sort((a, b) => state.bankrupt[a] === state.bankrupt[b]
      ? state.bankrupt[a] ? outRank(a) - outRank(b) : wealthFor(state, b) - wealthFor(state, a)
      : Number(state.bankrupt[a]) - Number(state.bankrupt[b]))
    return state.players.map((player, seat) => ({
      playerId: player.id,
      placement: state.bankrupt[seat] ? state.players.filter((_, index) => !state.bankrupt[index]).length + outRank(seat) : 1 + order.filter((other) => !state.bankrupt[other] && wealthFor(state, other) > wealthFor(state, seat)).length,
      disqualified: false,
      points: state.bankrupt[seat] ? 0 : wealthFor(state, seat),
    }))
  },

  publicSnapshot(state): GenericPublicState {
    return {
      gameKey: 'city-maharaja',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((player) => ({ ...player })),
      winnerId: state.winnerId,
      walkover: false,
      turnDeadline: state.deadline,
      data: {
        stage: state.stage,
        current: state.stage === 'trade' ? state.trade!.to : state.current,
        actingSeat: state.current,
        turn: state.turn,
        round: state.round,
        rounds: state.rounds,
        cardMix: state.cardMix,
        positions: state.positions,
        money: state.money,
        owners: state.owners,
        buildings: state.buildings,
        bankrupt: state.bankrupt,
        jammed: state.jammed,
        dice: state.dice,
        debt: state.debt,
        trade: state.trade,
        offersUsed: state.offersUsed,
        lastCard: state.lastCard,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(): GenericPrivateState | null {
    return null
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
