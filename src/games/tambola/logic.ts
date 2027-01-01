import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type TambolaTicket = (number | null)[][]
export type TambolaPrizeId = 'early-five' | 'four-corners' | 'top-line' | 'middle-line' | 'bottom-line' | 'full-house-1' | 'full-house-2'

export const TAMBOLA_PRIZES: ReadonlyArray<{ id: TambolaPrizeId; label: string; points: number }> = [
  { id: 'early-five', label: 'Early Five', points: 10 },
  { id: 'four-corners', label: 'Four Corners', points: 15 },
  { id: 'top-line', label: 'Top Line', points: 15 },
  { id: 'middle-line', label: 'Middle Line', points: 15 },
  { id: 'bottom-line', label: 'Bottom Line', points: 15 },
  { id: 'full-house-1', label: 'Full House', points: 40 },
  { id: 'full-house-2', label: 'Second Full House', points: 20 },
]

type PrizeResult = { playerIds: string[]; pointsEach: number }

export type TambolaState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  tickets: Record<string, TambolaTicket[]>
  ticketCount: number
  callMs: number
  autoMark: boolean
  fullHouseTarget: 1 | 2
  draw: number[]
  called: number[]
  scores: Record<string, number>
  prizes: Partial<Record<TambolaPrizeId, PrizeResult>>
  openClaims: Partial<Record<TambolaPrizeId, string[]>>
  blockedThrough: Record<string, number>
  nextCallAt: number | null
  pausedRemaining: number
  pauseReason: 'host' | 'away' | null
  winnerId: string | null
  notice: string
}

function randomIndex(max: number): number {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return Math.floor((values[0]! / 0x1_0000_0000) * max)
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

export function createTambolaTicket(): TambolaTicket {
  let masks: Set<number>[]
  do {
    masks = Array.from({ length: 3 }, () => new Set(shuffle(Array.from({ length: 9 }, (_, i) => i)).slice(0, 5)))
  } while (new Set(masks.flatMap((row) => [...row])).size !== 9)

  const values = Array.from({ length: 9 }, (_, col) => {
    const low = col === 0 ? 1 : col * 10
    const high = col === 8 ? 90 : col === 0 ? 9 : col * 10 + 9
    const count = masks.reduce((total, row) => total + Number(row.has(col)), 0)
    return shuffle(Array.from({ length: high - low + 1 }, (_, i) => low + i)).slice(0, count).sort((a, b) => a - b)
  })
  const offsets = Array(9).fill(0) as number[]
  return masks.map((mask) => Array.from({ length: 9 }, (_, col) => {
    if (!mask.has(col)) return null
    const offset = offsets[col] ?? 0
    offsets[col] = offset + 1
    return values[col]![offset]!
  }))
}

export function ticketIsValid(ticket: TambolaTicket): boolean {
  if (ticket.length !== 3 || ticket.some((row) => row.length !== 9 || row.filter((value) => value !== null).length !== 5)) return false
  const columnCounts = Array(9).fill(0) as number[]
  for (let col = 0; col < 9; col++) {
    const low = col === 0 ? 1 : col * 10
    const high = col === 8 ? 90 : col === 0 ? 9 : col * 10 + 9
    let previous = 0
    for (let row = 0; row < 3; row++) {
      const value = ticket[row]![col]
      if (value === null) continue
      if (value === undefined || !Number.isInteger(value) || value < low || value > high || value <= previous) return false
      previous = value
      columnCounts[col] = (columnCounts[col] ?? 0) + 1
    }
  }
  return columnCounts.every((count) => count >= 1)
}

export function validPrizeTicket(ticket: TambolaTicket, called: readonly number[], prize: TambolaPrizeId): boolean {
  const marked = ticket.map((row) => row.map((value) => value !== null && called.includes(value)))
  if (prize === 'early-five') return marked.flat().filter(Boolean).length >= 5
  if (prize === 'four-corners') {
    return [ticket[0]!, ticket[2]!].every((row) => {
      const values = row.filter((value): value is number => value !== null)
      return called.includes(values[0]!) && called.includes(values.at(-1)!)
    })
  }
  if (prize === 'top-line') return marked[0]!.filter(Boolean).length === 5
  if (prize === 'middle-line') return marked[1]!.filter(Boolean).length === 5
  if (prize === 'bottom-line') return marked[2]!.filter(Boolean).length === 5
  return ticket.flat().every((value) => value === null || called.includes(value))
}

function prizeAvailable(state: TambolaState, playerId: string, prize: TambolaPrizeId): boolean {
  if (state.prizes[prize] || state.openClaims[prize]?.includes(playerId)) return false
  if (prize === 'full-house-2' && state.fullHouseTarget !== 2) return false
  if (prize === 'full-house-2' && !state.prizes['full-house-1']) return false
  if (prize === 'full-house-2' && state.prizes['full-house-1']?.playerIds.includes(playerId)) return false
  return state.tickets[playerId]!.some((ticket) => validPrizeTicket(ticket, state.called, prize))
}

function pause(state: TambolaState, reason: 'host' | 'away', now: number): TambolaState {
  return {
    ...state,
    version: state.version + 1,
    pausedRemaining: state.nextCallAt === null ? state.pausedRemaining : Math.max(0, state.nextCallAt - now),
    nextCallAt: null,
    pauseReason: reason,
  }
}

function resume(state: TambolaState, now: number): TambolaState {
  return {
    ...state,
    version: state.version + 1,
    nextCallAt: now + Math.max(250, state.pausedRemaining),
    pauseReason: null,
  }
}

function finish(state: TambolaState, notice: string): TambolaState {
  const best = Math.max(...Object.values(state.scores))
  const leaders = state.players.filter((player) => state.scores[player.id] === best)
  return {
    ...state,
    version: state.version + 1,
    phase: 'finished',
    nextCallAt: null,
    winnerId: leaders.length === 1 ? leaders[0]!.id : null,
    notice,
  }
}

function settleClaims(state: TambolaState): TambolaState {
  const scores = { ...state.scores }
  const prizes = { ...state.prizes }
  for (const definition of TAMBOLA_PRIZES) {
    const claimants = state.openClaims[definition.id]
    if (!claimants?.length) continue
    const points = Math.ceil(definition.points / claimants.length)
    prizes[definition.id] = { playerIds: [...claimants], pointsEach: points }
    claimants.forEach((playerId) => { scores[playerId] = (scores[playerId] ?? 0) + points })
  }
  const next = { ...state, scores, prizes, openClaims: {} }
  if ((next.prizes['full-house-1'] && next.fullHouseTarget === 1) || next.prizes['full-house-2']) {
    return finish(next, 'Full House settled. What a game!')
  }
  return next
}

function callNext(state: TambolaState, now: number): TambolaState {
  const settled = settleClaims(state)
  if (settled.phase === 'finished') return settled
  if (settled.called.length >= 90) return finish(settled, 'All numbers called. Unclaimed prizes have lapsed.')
  const called = settled.draw[settled.called.length]!
  return {
    ...settled,
    version: settled.version + 1,
    called: [...settled.called, called],
    nextCallAt: now + (settled.called.length + 1 === 90 ? 15_000 : settled.callMs),
    notice: `Number ${called}.`,
  }
}

export const tambolaModule: GameModule<TambolaState> = {
  id: 'tambola',
  name: 'Tambola',
  minPlayers: 2,
  maxPlayers: 10,
  hasPrivateState: true,

  createState(gameId, players, settings: GameSettings, now): TambolaState {
    if (players.length < 2 || players.length > 10) throw new Error('Tambola requires 2 to 10 players.')
    const ticketCount = [1, 2, 3].includes(Number(settings.tickets)) ? Number(settings.tickets) : 1
    const callSeconds = [5, 8, 12].includes(Number(settings.callSeconds)) ? Number(settings.callSeconds) : 8
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((player) => ({ ...player })),
      tickets: Object.fromEntries(players.map((player) => [player.id, Array.from({ length: ticketCount }, createTambolaTicket)])),
      ticketCount,
      callMs: callSeconds * 1000,
      autoMark: settings.marking === 'auto',
      fullHouseTarget: settings.fullHouses === '2' || settings.fullHouses === 2 ? 2 : 1,
      draw: shuffle(Array.from({ length: 90 }, (_, i) => i + 1)),
      called: [],
      scores: Object.fromEntries(players.map((player) => [player.id, 0])),
      prizes: {},
      openClaims: {},
      blockedThrough: {},
      nextCallAt: now + callSeconds * 1000,
      pausedRemaining: 0,
      pauseReason: null,
      winnerId: null,
      notice: 'Tickets are ready. The first number is coming.',
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<TambolaState> {
    const reject = (reason: string): DispatchOutcome<TambolaState> => ({ state, status: 'rejected', reason })
    if (state.phase !== 'playing' || state.pauseReason !== null) return reject('The game is paused.')
    const actor = state.players.find((player) => player.id === actorId)
    if (!actor || !isRecord(rawAction) || rawAction.type !== 'claim' || typeof rawAction.prize !== 'string') return reject('Invalid claim.')
    if (rawAction.callCount !== state.called.length) return reject('That number has passed. Please use the current call.')
    const prize = rawAction.prize as TambolaPrizeId
    if (!TAMBOLA_PRIZES.some((entry) => entry.id === prize)) return reject('Unknown prize.')
    if (state.blockedThrough[actorId] !== undefined && state.called.length <= state.blockedThrough[actorId]!) return reject('Wait until two more numbers are called.')
    if (!prizeAvailable(state, actorId, prize)) {
      const blockedThrough = { ...state.blockedThrough, [actorId]: state.called.length + 2 }
      return {
        state: {
          ...state,
          version: state.version + 1,
          blockedThrough,
          notice: `${actor.name}, not yet. You can try again after two more numbers.`,
        },
        status: 'accepted',
        reason: null,
      }
    }
    const firstClaim = !(state.openClaims[prize]?.length)
    const openClaims = { ...state.openClaims, [prize]: [...(state.openClaims[prize] ?? []), actorId] }
    return {
      state: {
        ...state,
        version: state.version + 1,
        openClaims,
        nextCallAt: firstClaim ? Math.max(state.nextCallAt ?? now, now + 5000) : state.nextCallAt,
        notice: `${actor.name} claimed ${TAMBOLA_PRIZES.find((entry) => entry.id === prize)!.label}. Five seconds for shared claims.`,
      },
      status: 'accepted',
      reason: null,
    }
  },

  hostAction(state, rawAction, now): DispatchOutcome<TambolaState> {
    if (state.phase !== 'playing' || !isRecord(rawAction)) return { state, status: 'rejected', reason: 'There is nothing to pause.' }
    if (rawAction.type === 'pause' && state.pauseReason === null) {
      return { state: pause(state, 'host', now), status: 'accepted', reason: null }
    }
    if (rawAction.type === 'resume' && state.pauseReason === 'host') {
      return { state: resume(state, now), status: 'accepted', reason: null }
    }
    return { state, status: 'rejected', reason: 'That pause action is not available.' }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.pauseReason || state.nextCallAt === null || now < state.nextCallAt) return { state, changed: false }
    return { state: callNext(state, now), changed: true }
  },

  setConnection(state, playerId, connected, now) {
    const players = state.players.map((player) => player.id === playerId ? { ...player, connected } : player)
    let next = { ...state, players, version: state.version + 1 }
    if (state.phase !== 'playing') return next
    if (players.every((player) => !player.connected) && state.pauseReason === null) next = pause(next, 'away', now)
    else if (players.some((player) => player.connected) && state.pauseReason === 'away') next = resume(next, now)
    return next
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const rename = (value: string) => value === previousId ? nextId : value
    const tickets = { ...state.tickets }
    if (tickets[previousId]) {
      tickets[nextId] = tickets[previousId]!
      delete tickets[previousId]
    }
    const scores = { ...state.scores, [nextId]: state.scores[previousId] ?? 0 }
    delete scores[previousId]
    const prizes = Object.fromEntries(Object.entries(state.prizes).map(([key, value]) => [
      key, value ? { ...value, playerIds: value.playerIds.map(rename) } : value,
    ])) as TambolaState['prizes']
    const openClaims = Object.fromEntries(Object.entries(state.openClaims).map(([key, value]) => [key, value?.map(rename)]))
    const blockedThrough = { ...state.blockedThrough, [nextId]: state.blockedThrough[previousId] ?? 0 }
    delete blockedThrough[previousId]
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((player) => player.id === previousId ? { ...player, id: nextId } : player),
      tickets,
      scores,
      prizes,
      openClaims,
      blockedThrough,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (state) => state.version,
  getGameId: (state) => state.gameId,
  getPhase: (state) => state.phase,
  getPlayers: (state) => state.players,
  getWinnerId: (state) => state.winnerId,
  isWalkover: () => false,
  getTurnDeadline: (state) => state.nextCallAt,
  getPlacements(state): GamePlacement[] {
    return state.players.map((player) => ({
      playerId: player.id,
      placement: 1 + state.players.filter((other) => (state.scores[other.id] ?? 0) > (state.scores[player.id] ?? 0)).length,
      disqualified: false,
      points: state.scores[player.id] ?? 0,
    }))
  },

  publicSnapshot(state): GenericPublicState {
    const prizeList = TAMBOLA_PRIZES
      .filter((prize) => prize.id !== 'full-house-2' || state.fullHouseTarget === 2)
      .map((prize) => ({
        ...prize,
        available: prize.id !== 'full-house-2' || Boolean(state.prizes['full-house-1']),
        winnerIds: state.prizes[prize.id]?.playerIds ?? [],
        pointsEach: state.prizes[prize.id]?.pointsEach ?? 0,
        open: state.openClaims[prize.id] ?? [],
      }))
    return {
      gameKey: 'tambola',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((player) => ({ ...player })),
      winnerId: state.winnerId,
      walkover: false,
      turnDeadline: state.nextCallAt,
      data: {
        called: state.called,
        currentNumber: state.called.at(-1) ?? null,
        scores: state.scores,
        prizes: prizeList,
        callSeconds: state.callMs / 1000,
        paused: state.pauseReason !== null,
        pauseReason: state.pauseReason,
        blockedThrough: state.blockedThrough,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    const tickets = state.tickets[playerId]
    if (!tickets) return null
    return {
      gameKey: 'tambola',
      gameId: state.gameId,
      version: state.version,
      data: {
        tickets,
        autoMark: state.autoMark,
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => (isRecord(raw) ? raw as GenericPrivateState : null),
}
