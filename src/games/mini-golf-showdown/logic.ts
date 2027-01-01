import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { COURSES, type Point } from './courses'
import { SAMPLE_MS, simulateShot } from './physics'

export const SHOT_MS = 30_000
export const MAX_STROKES = 8
export const HOLE_END_MS = 8_000
const SETTLE_MS = 800

export type GolfStage = 'aim' | 'rolling' | 'holeEnd' | 'done'

export type GolfState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  holeCount: number
  hole: number
  stage: GolfStage
  /** Player indexes in the order they shoot on this hole. */
  order: number[]
  turn: number
  /** The arrays below are indexed like players. */
  balls: Point[]
  holed: boolean[]
  cards: number[][]
  shot: number
  path: Point[]
  mover: number | null
  deadline: number | null
  notice: string
}

const total = (card: number[]) => card.reduce((sum, strokes) => sum + strokes, 0)

const isDone = (state: GolfState, player: number) => (
  state.holed[player] === true || state.cards[player]![state.hole]! >= MAX_STROKES
)

function startHole(state: GolfState, hole: number, order: number[], now: number): GolfState {
  const course = COURSES[hole]!
  return {
    ...state,
    hole,
    order,
    turn: 0,
    stage: 'aim',
    balls: state.players.map(() => ({ ...course.tee })),
    holed: state.players.map(() => false),
    path: [],
    mover: null,
    shot: state.shot + 1,
    deadline: now + SHOT_MS,
    notice: `Hole ${hole + 1}: ${course.name}. ${state.players[order[0]!]!.name} starts.`,
  }
}

/** Moves on after a shot: next golfer, or the scorecard once everyone is done. */
function afterShot(state: GolfState, now: number): GolfState {
  for (let step = 1; step <= state.order.length; step++) {
    const turn = (state.turn + step) % state.order.length
    const player = state.order[turn]!
    if (isDone(state, player)) continue
    return {
      ...state,
      turn,
      stage: 'aim',
      path: [],
      mover: null,
      shot: state.shot + 1,
      deadline: now + SHOT_MS,
      notice: `${state.players[player]!.name} to shoot.`,
    }
  }
  return { ...state, stage: 'holeEnd', path: [], mover: null, deadline: now + HOLE_END_MS, notice: `Hole ${state.hole + 1} complete.` }
}

function afterHole(state: GolfState, now: number): GolfState {
  if (state.hole + 1 >= state.holeCount) {
    return { ...state, phase: 'finished', stage: 'done', deadline: null, notice: 'Round over!' }
  }
  const order = [...state.order].sort((a, b) => total(state.cards[a]!) - total(state.cards[b]!))
  return startHole(state, state.hole + 1, order, now)
}

/** Records strokes on the current hole, capped at the hole maximum. */
function addStrokes(state: GolfState, player: number, strokes: number): number[][] {
  return state.cards.map((card, index) => (
    index === player
      ? card.map((value, hole) => (hole === state.hole ? Math.min(MAX_STROKES, value + strokes) : value))
      : card
  ))
}

function winnerId(state: GolfState): string | null {
  if (state.phase !== 'finished') return null
  const totals = state.cards.map(total)
  const best = Math.min(...totals)
  const leaders = state.players.filter((_, index) => totals[index] === best)
  return leaders.length === 1 ? leaders[0]!.id : null
}

export const miniGolfModule: GameModule<GolfState> = {
  id: 'mini-golf-showdown',
  name: 'Mini-Golf Showdown',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): GolfState {
    if (players.length < 2 || players.length > 8) throw new Error('Mini-Golf Showdown requires 2 to 8 players.')
    const chosen = Number(settings.holes)
    const holeCount = [3, 6, 9, 18].includes(chosen) ? chosen : 3
    const order = players.map((_, index) => index)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j]!, order[i]!]
    }
    return startHole({
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      holeCount,
      hole: 0,
      stage: 'aim',
      order,
      turn: 0,
      balls: [],
      holed: [],
      cards: players.map(() => Array.from({ length: holeCount }, () => 0)),
      shot: 0,
      path: [],
      mover: null,
      deadline: null,
      notice: '',
    }, 0, order, now)
  },

  dispatch(state, actorId, action, now): DispatchOutcome<GolfState> {
    const reject = (reason: string): DispatchOutcome<GolfState> => ({ state, status: 'rejected', reason })
    if (state.phase !== 'playing') return reject('Game finished.')
    if (!isRecord(action) || action.type !== 'shot') return reject('Invalid action.')
    const player = state.order[state.turn]!
    if (state.players[player]!.id !== actorId) return reject('It is not your turn.')
    if (state.stage !== 'aim' || action.shot !== state.shot) return reject('That shot has passed.')
    const { angle, power } = action
    if (typeof angle !== 'number' || !Number.isFinite(angle) ||
        typeof power !== 'number' || !(power >= 1 && power <= 100)) return reject('Choose an aim and power.')

    const result = simulateShot(COURSES[state.hole]!, state.balls[player]!, angle, power)
    const cards = addStrokes(state, player, result.water ? 2 : 1)
    const name = state.players[player]!.name
    const strokes = cards[player]![state.hole]!
    const notice = result.holed
      ? `${name} sinks it in ${strokes}!`
      : result.water
        ? `Splash! ${name} takes a penalty stroke.`
        : strokes >= MAX_STROKES
          ? `${name} reached the ${MAX_STROKES}-stroke limit.`
          : `${name} has taken ${strokes}.`
    return {
      state: {
        ...state,
        version: state.version + 1,
        stage: 'rolling',
        balls: state.balls.map((ball, index) => (index === player ? result.end : ball)),
        holed: state.holed.map((value, index) => (index === player ? result.holed : value)),
        cards,
        path: result.path,
        mover: player,
        deadline: now + result.path.length * SAMPLE_MS + SETTLE_MS,
        notice,
      },
      status: 'accepted',
      reason: null,
    }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.deadline === null || now < state.deadline) return { state, changed: false }
    let next: GolfState
    if (state.stage === 'aim') {
      const player = state.order[state.turn]!
      next = afterShot({ ...state, cards: addStrokes(state, player, 1) }, now)
      next = { ...next, notice: `${state.players[player]!.name} ran out of time (+1). ${next.notice}` }
    } else {
      next = state.stage === 'rolling' ? afterShot(state, now) : afterHole(state, now)
    }
    return { state: { ...next, version: state.version + 1 }, changed: true }
  },

  skipAway(state, playerId, now) {
    if (state.phase !== 'playing' || state.stage !== 'aim' || state.players[state.order[state.turn]!]?.id !== playerId) return null
    return miniGolfModule.advanceClock({ ...state, deadline: now }, now).state
  },

  setConnection(state, playerId, connected) {
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)),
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
  getWinnerId: winnerId,
  isWalkover: () => false,
  getTurnDeadline: (s) => s.deadline,

  getPlacements(state): GamePlacement[] {
    const totals = state.cards.map(total)
    return state.players.map((p, index) => ({
      playerId: p.id,
      placement: 1 + totals.filter((other) => other < totals[index]!).length,
      disqualified: false,
      // Fewer strokes means more platform points.
      points: state.holeCount * MAX_STROKES - totals[index]!,
    }))
  },

  publicSnapshot(state): GenericPublicState {
    // Players are listed in shooting order so the shared turn strip is correct.
    const players = state.order.map((index) => ({ ...state.players[index]! }))
    return {
      gameKey: 'mini-golf-showdown',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players,
      winnerId: winnerId(state),
      walkover: false,
      turnDeadline: state.deadline,
      data: {
        stage: state.stage,
        hole: state.hole,
        holeCount: state.holeCount,
        current: state.turn,
        shot: state.shot,
        golfers: state.order.map((index) => ({
          id: state.players[index]!.id,
          ball: state.balls[index]!,
          holed: state.holed[index]!,
          card: state.cards[index]!,
        })),
        holedIds: state.players.filter((_, index) => state.holed[index]).map((p) => p.id),
        moverId: state.mover === null ? null : state.players[state.mover]!.id,
        path: state.path,
        // Sent as time left, not a deadline, so a phone with a wrong clock still counts correctly.
        remainingMs: state.deadline === null ? 0 : Math.max(0, state.deadline - Date.now()),
        notice: state.notice,
      },
    }
  },

  privateSnapshot: (): GenericPrivateState | null => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
