import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import {
  MANUAL_PAGES, MODULE_KINDS, makePuzzle, shuffled,
  solveButton, solveCode, solveSymbols, solveWires,
  type ModuleKind, type Puzzle,
} from './puzzles'

export type BombModule = {
  puzzle: Puzzle
  solved: boolean
  cut: number[]
  pressed: string[]
}

export type DefuseStage = 'ready' | 'bomb' | 'done'

export type DefuseState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  stage: DefuseStage
  bombCount: number
  bombSeconds: number
  moduleCount: number
  bombIndex: number
  defuser: number
  modules: BombModule[]
  mistakes: number
  results: boolean[]
  score: number
  teamWon: boolean | null
  deadline: number | null
  takeoverAt: number | null
  notice: string
}

export const READY_MS = 8_000
export const TAKEOVER_MS = 30_000
export const MAX_MISTAKES = 3
export const DEFUSE_POINTS = 100
// A phone's countdown can lag the host's by the network delay.
const TIMER_SLACK_SECONDS = 3

const DIFFICULTY: Record<string, number> = { easy: 2, normal: 3, hard: 4 }

export function formatTimer(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function buildBomb(moduleCount: number): BombModule[] {
  return shuffled(MODULE_KINDS).slice(0, moduleCount)
    .map((kind) => ({ puzzle: makePuzzle(kind), solved: false, cut: [], pressed: [] }))
}

function nextConnected(players: GamePlayer[], from: number): number {
  for (let step = 1; step <= players.length; step++) {
    const index = (from + step) % players.length
    if (players[index]!.connected) return index
  }
  return (from + 1) % players.length
}

function takeoverAtFor(players: GamePlayer[], defuser: number, now: number): number | null {
  return players[defuser]!.connected ? null : now + TAKEOVER_MS
}

function endBomb(state: DefuseState, defused: boolean, now: number, notice: string): DefuseState {
  const secondsLeft = Math.max(0, Math.floor(((state.deadline ?? now) - now) / 1000))
  const results = [...state.results, defused]
  const score = state.score + (defused ? DEFUSE_POINTS + secondsLeft : 0)

  if (results.length >= state.bombCount) {
    const teamWon = results.filter(Boolean).length * 2 > state.bombCount
    return {
      ...state,
      phase: 'finished',
      stage: 'done',
      results,
      score,
      teamWon,
      deadline: null,
      takeoverAt: null,
      notice: `${notice} ${teamWon ? 'The team wins!' : 'The team loses.'}`,
    }
  }

  const defuser = nextConnected(state.players, state.defuser)
  return {
    ...state,
    stage: 'ready',
    results,
    score,
    bombIndex: state.bombIndex + 1,
    defuser,
    modules: buildBomb(state.moduleCount),
    mistakes: 0,
    deadline: now + READY_MS,
    takeoverAt: takeoverAtFor(state.players, defuser, now),
    notice: `${notice} ${state.players[defuser]!.name} defuses the next bomb.`,
  }
}

function replaceModule(state: DefuseState, index: number, module: BombModule): DefuseState {
  return { ...state, modules: state.modules.map((entry, i) => (i === index ? module : entry)) }
}

function mistake(state: DefuseState, now: number): DefuseState {
  const mistakes = state.mistakes + 1
  if (mistakes >= MAX_MISTAKES) return endBomb({ ...state, mistakes }, false, now, 'Boom! Three mistakes.')
  return { ...state, mistakes, notice: `Wrong move! ${MAX_MISTAKES - mistakes} left before it blows.` }
}

function solveModule(state: DefuseState, index: number, module: BombModule, now: number): DefuseState {
  const next = replaceModule(state, index, { ...module, solved: true })
  if (next.modules.every((entry) => entry.solved)) return endBomb(next, true, now, 'Bomb defused!')
  const title = MANUAL_PAGES.find((page) => page.kind === module.puzzle.kind)!.title
  return { ...next, notice: `${title} module solved.` }
}

const ACTION_KINDS: Record<string, ModuleKind> = { cut: 'wires', symbol: 'symbols', button: 'button', code: 'code' }

/** Returns the next state, or the reason the action is not allowed. */
function applyAction(state: DefuseState, actorId: string, action: Record<string, unknown>, now: number): DefuseState | string {
  if (state.players[state.defuser]?.id !== actorId) return 'Only the defuser can touch the bomb.'
  if (state.stage !== 'bomb' || action.bomb !== state.bombIndex) return 'That bomb is not live.'
  if (state.deadline !== null && now >= state.deadline) return 'Too late.'

  const index = state.modules.findIndex((entry) => entry.puzzle.kind === ACTION_KINDS[String(action.type)])
  const module = state.modules[index]
  if (!module) return 'That module is not on this bomb.'
  if (module.solved) return 'That module is already solved.'
  const { puzzle } = module

  if (puzzle.kind === 'wires') {
    const wire = action.wire
    if (typeof wire !== 'number' || !puzzle.wires[wire] || module.cut.includes(wire)) return 'Choose an uncut wire.'
    const cut = { ...module, cut: [...module.cut, wire] }
    return wire === solveWires(puzzle.wires)
      ? solveModule(state, index, cut, now)
      : mistake(replaceModule(state, index, cut), now)
  }

  if (puzzle.kind === 'symbols') {
    const symbol = action.symbol
    if (typeof symbol !== 'string' || !puzzle.symbols.includes(symbol) || module.pressed.includes(symbol)) {
      return 'Choose a symbol you have not pressed.'
    }
    const order = solveSymbols(puzzle.symbols)
    if (order[module.pressed.length] !== symbol) return mistake(state, now)
    const pressed = { ...module, pressed: [...module.pressed, symbol] }
    return pressed.pressed.length === order.length
      ? solveModule(state, index, pressed, now)
      : { ...replaceModule(state, index, pressed), notice: 'Symbol accepted.' }
  }

  if (puzzle.kind === 'button') {
    const digit = solveButton(puzzle.colour, puzzle.label)
    if (action.mode === 'tap') return digit === null ? solveModule(state, index, module, now) : mistake(state, now)
    if (action.mode !== 'hold' || typeof action.seconds !== 'number' || !Number.isInteger(action.seconds)) {
      return 'Press or hold the button.'
    }
    const actual = Math.ceil(((state.deadline ?? now) - now) / 1000)
    const onTime = Math.abs(actual - action.seconds) <= TIMER_SLACK_SECONDS
    return digit !== null && onTime && formatTimer(action.seconds).includes(String(digit))
      ? solveModule(state, index, module, now)
      : mistake(state, now)
  }

  if (typeof action.code !== 'string' || !/^\d{3}$/.test(action.code)) return 'Enter three digits.'
  return action.code === solveCode(puzzle.batteries, puzzle.lamp, puzzle.serial)
    ? solveModule(state, index, module, now)
    : mistake(state, now)
}

/** Pages are split across connected non-defusers; extra holders get a second copy. */
export function manualPagesFor(state: DefuseState, playerId: string): ModuleKind[] {
  const holders = state.players.filter((p, index) => index !== state.defuser && p.connected)
  const seat = holders.findIndex((p) => p.id === playerId)
  if (seat < 0) return []
  return MODULE_KINDS.filter((_, page) => (
    holders.length <= MODULE_KINDS.length ? page % holders.length === seat : page === seat % MODULE_KINDS.length
  ))
}

export const bombDefuseModule: GameModule<DefuseState> = {
  id: 'bomb-defuse',
  name: 'Bomb Defuse',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: true,

  createState(gameId, players, settings: GameSettings, now): DefuseState {
    if (players.length < 2 || players.length > 8) throw new Error('Bomb Defuse requires 2 to 8 players.')
    const roster = players.map((p) => ({ ...p }))
    const seconds = Number(settings.bombSeconds)
    const moduleCount = DIFFICULTY[String(settings.difficulty)] ?? 3
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: roster,
      stage: 'ready',
      bombCount: String(settings.bombs) === '5' ? 5 : 3,
      bombSeconds: seconds === 120 || seconds === 240 ? seconds : 180,
      moduleCount,
      bombIndex: 0,
      defuser: 0,
      modules: buildBomb(moduleCount),
      mistakes: 0,
      results: [],
      score: 0,
      teamWon: null,
      deadline: now + READY_MS,
      takeoverAt: takeoverAtFor(roster, 0, now),
      notice: `${roster[0]!.name} defuses first. Manual holders, read your pages.`,
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<DefuseState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction)) return { state, status: 'rejected', reason: 'Invalid action.' }
    const result = applyAction(state, actorId, rawAction, now)
    if (typeof result === 'string') return { state, status: 'rejected', reason: result }
    return { state: { ...result, version: state.version + 1 }, status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing') return { state, changed: false }
    let next = state
    if (next.takeoverAt !== null && now >= next.takeoverAt) {
      const defuser = nextConnected(next.players, next.defuser)
      if (next.players[defuser]!.connected) {
        next = { ...next, defuser, takeoverAt: null, notice: `${next.players[defuser]!.name} takes over the bomb.` }
      }
    }
    if (next.deadline !== null && now >= next.deadline) {
      next = next.stage === 'ready'
        ? { ...next, stage: 'bomb', deadline: now + next.bombSeconds * 1000, notice: 'The bomb is live!' }
        : endBomb(next, false, now, 'Boom! Time ran out.')
    }
    if (next === state) return { state, changed: false }
    return { state: { ...next, version: state.version + 1 }, changed: true }
  },

  skipAway(state, playerId, now) {
    if (state.players[state.defuser]?.id !== playerId || state.takeoverAt === null) return null
    const result = bombDefuseModule.advanceClock({ ...state, takeoverAt: now }, now)
    return result.changed ? result.state : null
  },

  setConnection(state, playerId, connected, now) {
    const players = state.players.map((p) => (p.id === playerId ? { ...p, connected } : p))
    const isDefuser = players[state.defuser]?.id === playerId
    return {
      ...state,
      version: state.version + 1,
      players,
      takeoverAt: isDefuser ? takeoverAtFor(players, state.defuser, now) : state.takeoverAt,
    }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: () => null,
  isWalkover: () => false,
  getTurnDeadline: (s) => s.deadline,
  teamWon: (s) => s.teamWon === true,

  getPlacements(state): GamePlacement[] {
    return state.players.map((p) => ({ playerId: p.id, placement: 1, disqualified: false, points: state.score }))
  },

  publicSnapshot(state): GenericPublicState {
    // Puzzle details go only to the defuser; the shared screen sees progress.
    return {
      gameKey: 'bomb-defuse',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: null,
      walkover: false,
      turnDeadline: state.deadline,
      data: {
        stage: state.stage,
        defuserId: state.players[state.defuser]!.id,
        bombIndex: state.bombIndex,
        bombCount: state.bombCount,
        // Sent as time left, not a deadline, so a phone with a wrong clock still counts correctly.
        remainingMs: state.deadline === null ? 0 : Math.max(0, state.deadline - Date.now()),
        mistakes: state.mistakes,
        modules: state.stage === 'bomb'
          ? state.modules.map((entry) => ({ kind: entry.puzzle.kind, solved: entry.solved }))
          : [],
        results: state.results,
        score: state.score,
        teamWon: state.teamWon,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    if (!state.players.some((p) => p.id === playerId)) return null
    const isDefuser = state.players[state.defuser]!.id === playerId
    return {
      gameKey: 'bomb-defuse',
      gameId: state.gameId,
      version: state.version,
      data: isDefuser
        ? { modules: state.stage === 'bomb' ? state.modules : [], pages: [] }
        : { modules: [], pages: manualPagesFor(state, playerId) },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => (isRecord(raw) ? (raw as GenericPrivateState) : null),
}
