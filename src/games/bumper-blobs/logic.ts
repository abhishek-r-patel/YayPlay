import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { MAX_SPEED, SAMPLE_MS, simulateLaunch, type Point } from './physics'

export const AIM_MS = 15_000
export const ROUND_END_MS = 6_000
export const START_RADIUS = 50
export const SHRINK = 0.92
export const MAX_TURNS = 10
export const NUDGE_SPEED = 30
/** Several ghosts pushing one blob cannot add more than this. */
export const MAX_NUDGE_SPEED = 40
const SETTLE_MS = 800

export type BlobStage = 'aim' | 'rolling' | 'roundEnd' | 'done'

/** A living blob chooses a launch; a ghost chooses a blob to nudge, or null to skip. */
export type Choice =
  | { type: 'aim'; angle: number; power: number }
  | { type: 'nudge'; target: number | null; angle: number }

export type BumperState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  rounds: number
  round: number
  turn: number
  stage: BlobStage
  /** Changes every turn so late actions are refused. */
  shot: number
  radius: number
  /** The arrays below are indexed like players. */
  blobs: Point[]
  fellOn: (number | null)[]
  scores: number[]
  choices: (Choice | null)[]
  paths: number[][]
  deadline: number | null
  notice: string
}

function startTurn(state: BumperState, turn: number, now: number, notice: string): BumperState {
  return {
    ...state,
    turn,
    stage: 'aim',
    shot: state.shot + 1,
    choices: state.players.map(() => null),
    paths: [],
    deadline: now + AIM_MS,
    notice,
  }
}

function startRound(state: BumperState, round: number, now: number): BumperState {
  const offset = Math.random() * Math.PI * 2
  const count = state.players.length
  const blobs = state.players.map((_, i) => {
    const angle = offset + (i * Math.PI * 2) / count
    return {
      x: Math.round(Math.cos(angle) * START_RADIUS * 6.5) / 10,
      y: Math.round(Math.sin(angle) * START_RADIUS * 6.5) / 10,
    }
  })
  return startTurn(
    { ...state, round, radius: START_RADIUS, blobs, fellOn: state.players.map(() => null) },
    1,
    now,
    `Round ${round + 1}: aim and launch!`,
  )
}

/** True once every connected player has chosen, and at least one player has. */
function everyoneReady(state: BumperState): boolean {
  return state.choices.some((choice) => choice !== null) &&
    state.players.every((player, i) => !player.connected || state.choices[i] !== null)
}

const velocity = (angle: number, speed: number): Point => ({
  x: Math.cos((angle * Math.PI) / 180) * speed,
  y: Math.sin((angle * Math.PI) / 180) * speed,
})

function fallNotice(state: BumperState, fallen: number[], otherwise: string): string {
  if (fallen.length === 0) return otherwise
  return `${fallen.map((i) => state.players[i]!.name).join(', ')} fell off!`
}

/** Launches everyone at once. */
function launch(state: BumperState, now: number): BumperState {
  const velocities = state.players.map((_, i) => {
    const own = state.choices[i]
    const move = own?.type === 'aim' && state.fellOn[i] === null
      // Square root makes the distance slid roughly proportional to power.
      ? velocity(own.angle, MAX_SPEED * Math.sqrt(own.power / 100))
      : { x: 0, y: 0 }
    const push = state.choices.reduce((sum, choice) => {
      if (choice?.type !== 'nudge' || choice.target !== i) return sum
      const nudge = velocity(choice.angle, NUDGE_SPEED)
      return { x: sum.x + nudge.x, y: sum.y + nudge.y }
    }, { x: 0, y: 0 })
    const strength = Math.hypot(push.x, push.y)
    const capped = strength > MAX_NUDGE_SPEED ? MAX_NUDGE_SPEED / strength : 1
    return { x: move.x + push.x * capped, y: move.y + push.y * capped }
  })

  const result = simulateLaunch(state.blobs, velocities, state.fellOn.map((turn) => turn !== null), state.radius)
  const fallen = state.players.map((_, i) => i).filter((i) => result.fell[i])
  const frames = Math.max(0, ...result.paths.map((path) => path.length / 2))
  return {
    ...state,
    stage: 'rolling',
    blobs: result.end,
    fellOn: state.fellOn.map((turn, i) => (result.fell[i] ? state.turn : turn)),
    paths: result.paths,
    deadline: now + frames * SAMPLE_MS + SETTLE_MS,
    notice: fallNotice(state, fallen, 'Launch!'),
  }
}

/** Points for one round: one per blob outlasted, plus 2 for the longest survivors. */
export function roundPoints(fellOn: (number | null)[]): number[] {
  const rank = fellOn.map((turn) => turn ?? Infinity)
  const best = Math.max(...rank)
  return rank.map((mine) => rank.filter((other) => other < mine).length + (mine === best ? 2 : 0))
}

/** After the blobs stop: shrink the platform, then end the round or start the next turn. */
function afterLaunch(state: BumperState, now: number): BumperState {
  const radius = Math.round(state.radius * SHRINK * 10) / 10
  const stranded = state.blobs
    .map((_, i) => i)
    .filter((i) => state.fellOn[i] === null && Math.hypot(state.blobs[i]!.x, state.blobs[i]!.y) > radius)
  const fellOn = state.fellOn.map((turn, i) => (stranded.includes(i) ? state.turn : turn))
  const next = { ...state, radius, fellOn, paths: [] }
  const alive = fellOn.filter((turn) => turn === null).length

  if (alive > 1 && state.turn < MAX_TURNS) {
    return startTurn(next, state.turn + 1, now, fallNotice(state, stranded, 'The platform shrank.'))
  }

  const points = roundPoints(fellOn)
  const winners = state.players.filter((_, i) => points[i] === Math.max(...points)).map((p) => p.name)
  return {
    ...next,
    stage: 'roundEnd',
    scores: state.scores.map((score, i) => score + points[i]!),
    deadline: now + ROUND_END_MS,
    notice: `Round ${state.round + 1} goes to ${winners.join(' and ')}!`,
  }
}

function afterRound(state: BumperState, now: number): BumperState {
  if (state.round + 1 < state.rounds) return startRound(state, state.round + 1, now)
  return { ...state, phase: 'finished', stage: 'done', deadline: null, notice: 'Match over!' }
}

function winnerId(state: BumperState): string | null {
  if (state.phase !== 'finished') return null
  const best = Math.max(...state.scores)
  const leaders = state.players.filter((_, i) => state.scores[i] === best)
  return leaders.length === 1 ? leaders[0]!.id : null
}

const isAngle = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export const bumperBlobsModule: GameModule<BumperState> = {
  id: 'bumper-blobs',
  name: 'Bumper Blobs',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): BumperState {
    if (players.length < 2 || players.length > 8) throw new Error('Bumper Blobs requires 2 to 8 players.')
    const chosen = Number(settings.rounds)
    return startRound({
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      rounds: [3, 5, 7].includes(chosen) ? chosen : 3,
      round: 0,
      turn: 1,
      stage: 'aim',
      shot: 0,
      radius: START_RADIUS,
      blobs: [],
      fellOn: [],
      scores: players.map(() => 0),
      choices: [],
      paths: [],
      deadline: null,
      notice: '',
    }, 0, now)
  },

  dispatch(state, actorId, action, now): DispatchOutcome<BumperState> {
    const reject = (reason: string): DispatchOutcome<BumperState> => ({ state, status: 'rejected', reason })
    if (state.phase !== 'playing') return reject('Game finished.')
    const actor = state.players.findIndex((p) => p.id === actorId)
    if (actor < 0 || !isRecord(action)) return reject('Invalid action.')
    if (state.stage !== 'aim' || action.shot !== state.shot) return reject('That turn has passed.')
    if (state.choices[actor] !== null) return reject('You have already locked in.')
    const alive = state.fellOn[actor] === null

    let choice: Choice
    if (action.type === 'aim' && alive) {
      const { angle, power } = action
      if (!isAngle(angle) || typeof power !== 'number' || !(power >= 0 && power <= 100)) return reject('Choose an aim and power.')
      choice = { type: 'aim', angle, power }
    } else if (action.type === 'nudge' && !alive) {
      const { targetId, angle } = action
      if (targetId === null) {
        choice = { type: 'nudge', target: null, angle: 0 }
      } else {
        const target = state.players.findIndex((p) => p.id === targetId)
        if (target < 0 || state.fellOn[target] !== null || !isAngle(angle)) return reject('Choose a blob that is still on the platform.')
        choice = { type: 'nudge', target, angle }
      }
    } else {
      return reject('Invalid action.')
    }

    const chosen = { ...state, choices: state.choices.map((value, i) => (i === actor ? choice : value)) }
    const next = everyoneReady(chosen) ? launch(chosen, now) : chosen
    return { state: { ...next, version: state.version + 1 }, status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.deadline === null) return { state, changed: false }
    const due = now >= state.deadline
    let next: BumperState
    // A player who disconnects must not hold up the others.
    if (state.stage === 'aim' && (due || everyoneReady(state))) next = launch(state, now)
    else if (state.stage === 'rolling' && due) next = afterLaunch(state, now)
    else if (state.stage === 'roundEnd' && due) next = afterRound(state, now)
    else return { state, changed: false }
    return { state: { ...next, version: state.version + 1 }, changed: true }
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
    return state.players.map((p, i) => ({
      playerId: p.id,
      placement: 1 + state.scores.filter((other) => other > state.scores[i]!).length,
      disqualified: false,
      points: state.scores[i]!,
    }))
  },

  publicSnapshot(state): GenericPublicState {
    return {
      gameKey: 'bumper-blobs',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: winnerId(state),
      walkover: false,
      turnDeadline: state.deadline,
      data: {
        stage: state.stage,
        round: state.round,
        rounds: state.rounds,
        turn: state.turn,
        shot: state.shot,
        radius: state.radius,
        nextRadius: Math.round(state.radius * SHRINK * 10) / 10,
        blobs: state.players.map((p, i) => ({
          id: p.id,
          ...state.blobs[i]!,
          out: state.fellOn[i] !== null,
          score: state.scores[i]!,
        })),
        // Only who has locked in is shared; the aims themselves stay with the host.
        readyIds: state.players.filter((_, i) => state.choices[i] !== null).map((p) => p.id),
        paths: state.paths,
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
