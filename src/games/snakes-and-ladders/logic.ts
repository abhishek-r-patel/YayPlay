import { expireTurn, isRecord, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type BoardPresetId = 'classic' | 'turbo' | 'gauntlet'

export type BoardPreset = {
  id: BoardPresetId
  label: string
  ladders: Record<number, number>
  snakes: Record<number, number>
}

export const BOARD_PRESETS: Record<BoardPresetId, BoardPreset> = {
  classic: {
    id: 'classic',
    label: 'Classic 10×10',
    ladders: { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 },
    snakes: { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 },
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo Climbers',
    ladders: { 2: 23, 8: 34, 15: 44, 27: 56, 39: 63, 48: 77, 60: 88, 74: 94 },
    snakes: { 32: 12, 58: 37, 79: 52, 92: 71, 98: 66 },
  },
  gauntlet: {
    id: 'gauntlet',
    label: 'Snake Gauntlet',
    ladders: { 6: 25, 19: 41, 36: 57, 50: 69, 68: 89 },
    snakes: { 16: 5, 29: 11, 45: 22, 55: 33, 66: 43, 76: 53, 84: 47, 94: 70, 97: 61, 99: 40 },
  },
}

export type SnakesState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  presetId: BoardPresetId
  turnDurationMs: number | null
  turnDeadline: number | null
  positions: Record<string, number>
  finishedOrder: string[]
  current: number
  lastRoll: number | null
  lastMove: string | null
  winnerId: string | null
  walkover: boolean
}

function ordinal(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

function nextActiveIndex(players: GamePlayer[], fromIdx: number, finishedOrder: string[]): number {
  const finished = new Set(finishedOrder)
  for (let step = 1; step <= players.length; step++) {
    const idx = (fromIdx + step) % players.length
    if (!finished.has(players[idx]!.id)) return idx
  }
  return fromIdx
}

function rollDie(): number {
  const arr = new Uint32Array(1)
  crypto.getRandomValues(arr)
  return (arr[0]! % 6) + 1
}

export function squareToGrid(square: number): { row: number; col: number } {
  const zero = Math.max(0, Math.min(99, square - 1))
  const rowFromBottom = Math.floor(zero / 10)
  const colRaw = zero % 10
  const col = rowFromBottom % 2 === 0 ? colRaw : 9 - colRaw
  return { row: 9 - rowFromBottom, col }
}

export const snakesModule: GameModule<SnakesState> = {
  id: 'snakes-and-ladders',
  name: 'Snakes and Ladders',
  minPlayers: 2,
  maxPlayers: 6,
  hasPrivateState: false,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): SnakesState {
    if (players.length < 2 || players.length > 6) {
      throw new Error('Snakes and Ladders requires 2 to 6 players.')
    }
    const rawPreset = settings.boardPreset
    const presetId: BoardPresetId = rawPreset === 'turbo' || rawPreset === 'gauntlet' ? rawPreset : 'classic'
    const turnDurationMs = parseTurnMs(settings)
    const positions = Object.fromEntries(players.map((p) => [p.id, 1]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      presetId,
      turnDurationMs,
      turnDeadline: turnDurationMs ? now + turnDurationMs : null,
      positions,
      finishedOrder: [],
      current: 0,
      lastRoll: null,
      lastMove: 'Everyone starts on square 1.',
      winnerId: null,
      walkover: false,
    }
  },

  dispatch(state: SnakesState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<SnakesState> {
    if (state.phase !== 'playing') {
      return { state, status: 'rejected', reason: 'The game has already finished.' }
    }
    if (!isRecord(rawAction) || rawAction.type !== 'roll') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }
    const active = state.players[state.current]
    if (!active || active.id !== actorId) {
      return { state, status: 'rejected', reason: 'It is not your turn.' }
    }
    const isTest = typeof process !== 'undefined' && process.env?.VITEST === 'true'
    const overrideRoll = isTest && typeof rawAction._testRoll === 'number' && rawAction._testRoll >= 1 && rawAction._testRoll <= 6
      ? rawAction._testRoll
      : null
    const roll = overrideRoll ?? rollDie()
    const preset = BOARD_PRESETS[state.presetId]
    const from = state.positions[active.id] ?? 1
    let to = from + roll
    let note = `${active.name} rolled ${roll}`

    if (to > 100) {
      to = from
      note += ` — needs exact roll to reach 100, stays on ${from}.`
    } else if (preset.ladders[to] !== undefined) {
      const top = preset.ladders[to]!
      note += ` → ladder from ${to} to ${top}!`
      to = top
    } else if (preset.snakes[to] !== undefined) {
      const tail = preset.snakes[to]!
      note += ` → snake from ${to} to ${tail}!`
      to = tail
    } else {
      note += ` → moved to ${to}.`
    }

    const finishedOrder = state.finishedOrder ?? []
    if (finishedOrder.includes(active.id)) {
      return { state, status: 'rejected', reason: 'You have already finished this race.' }
    }
    const positions = { ...state.positions, [active.id]: to }
    if (to === 100) {
      const nextFinished = [...finishedOrder, active.id]
      const remaining = state.players.filter((p) => !nextFinished.includes(p.id))
      const rankLabel = ordinal(nextFinished.length)
      if (state.players.length <= 2 || remaining.length <= 1) {
        const winnerId = nextFinished[0] ?? active.id
        const lastPlayer = remaining[0]
        const finishMessage = state.players.length <= 2
          ? `${active.name} rolled ${roll} and reached 100! ${active.name} wins!`
          : `${active.name} finished ${rankLabel}!${lastPlayer ? ` ${lastPlayer.name} is last.` : ''} Game over!`
        return {
          state: {
            ...state,
            version: state.version + 1,
            phase: 'finished',
            positions,
            finishedOrder: nextFinished,
            lastRoll: roll,
            lastMove: finishMessage,
            winnerId,
            turnDeadline: null,
          },
          status: 'accepted',
          reason: null,
        }
      }
      const nextIdx = nextActiveIndex(state.players, state.current, nextFinished)
      return {
        state: {
          ...state,
          version: state.version + 1,
          positions,
          finishedOrder: nextFinished,
          lastRoll: roll,
          lastMove: `${active.name} rolled ${roll}, reached 100 and finished ${rankLabel}! ${remaining.length} players left.`,
          current: nextIdx,
          turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
        },
        status: 'accepted',
        reason: null,
      }
    }

    return {
      state: {
        ...state,
        version: state.version + 1,
        positions,
        lastRoll: roll,
        lastMove: note,
        current: nextActiveIndex(state.players, state.current, finishedOrder),
        turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
      },
      status: 'accepted',
      reason: null,
    }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const active = state.players[state.current]
    const finishedOrder = state.finishedOrder ?? []
    return {
      state: {
        ...state,
        version: state.version + 1,
        current: nextActiveIndex(state.players, state.current, finishedOrder),
        turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
        lastMove: `${active?.name ?? 'Player'} ran out of time — turn skipped.`,
      },
      changed: true,
    }
  },

  skipAway: (state, playerId, now) => expireTurn(snakesModule.advanceClock, state, playerId, now),

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    const positions = { ...state.positions }
    if (previousId in positions) {
      positions[nextId] = positions[previousId]!
      delete positions[previousId]
    }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      positions,
      finishedOrder: (state.finishedOrder ?? []).map((id) => (id === previousId ? nextId : id)),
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

  getPlacements(state: SnakesState): GamePlacement[] {
    const finishedOrder = state.finishedOrder ?? []
    const finishedSet = new Set(finishedOrder)
    const finishedPlayers = finishedOrder
      .map((id) => state.players.find((p) => p.id === id))
      .filter((p): p is GamePlayer => Boolean(p))
    const unfinished = state.players
      .filter((p) => !finishedSet.has(p.id))
      .sort((a, b) => (state.positions[b.id] ?? 1) - (state.positions[a.id] ?? 1))
    const ordered = [...finishedPlayers, ...unfinished]
    return ordered.map((p, idx) => ({
      playerId: p.id,
      placement: idx + 1,
      disqualified: false,
      points: state.winnerId === p.id ? 1 : 0,
    }))
  },

  publicSnapshot(state: SnakesState): GenericPublicState {
    return {
      gameKey: 'snakes-and-ladders',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        presetId: state.presetId,
        positions: state.positions,
        finishedOrder: state.finishedOrder ?? [],
        current: state.current,
        lastRoll: state.lastRoll,
        lastMove: state.lastMove,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
