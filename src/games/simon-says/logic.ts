import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type SimonPad = 0 | 1 | 2 | 3
export const SIMON_PADS: ReadonlyArray<{ id: SimonPad; label: string; shape: string; hex: string }> = [
  { id: 0, label: 'Coral', shape: '●', hex: '#d4474d' },
  { id: 1, label: 'Cobalt', shape: '◆', hex: '#1f5796' },
  { id: 2, label: 'Teal', shape: '■', hex: '#1e6d61' },
  { id: 3, label: 'Brass', shape: '▲', hex: '#d9a441' },
]

/** Time for the TV to load the board, and for everyone to look up, before the first pattern. */
export const READY_MS = 5_000
const PAD_MS = 800
const INPUT_MS = 15_000

export type SimonState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: 'ready' | 'playback' | 'input' | 'reveal'
  readyEndsAt: number
  players: GamePlayer[]
  totalRounds: number
  round: number
  sequence: SimonPad[]
  playbackEndsAt: number
  turnDeadline: number | null
  submissions: Record<string, { taps: SimonPad[]; correctRun: number; points: number }>
  scores: Record<string, number>
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function makeSequence(length: number): SimonPad[] {
  const rand = new Uint32Array(length)
  crypto.getRandomValues(rand)
  return Array.from({ length }, (_, i) => (rand[i]! % 4) as SimonPad)
}

function playbackTimes(sequence: SimonPad[], startsAt: number): Pick<SimonState, 'playbackEndsAt' | 'turnDeadline'> {
  const playbackEndsAt = startsAt + sequence.length * PAD_MS
  return { playbackEndsAt, turnDeadline: playbackEndsAt + INPUT_MS }
}

export function scoreOpeningRun(expected: SimonPad[], actual: SimonPad[]): number {
  let run = 0
  for (let i = 0; i < Math.min(expected.length, actual.length); i++) {
    if (expected[i] !== actual[i]) break
    run++
  }
  return run
}

export const simonSaysModule: GameModule<SimonState> = {
  id: 'simon-says',
  name: 'Simon Says',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): SimonState {
    if (players.length < 2 || players.length > 8) throw new Error('Simon Says requires 2 to 8 players.')
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 3 || rawRounds === 5 || rawRounds === 7 || rawRounds === 10 ? rawRounds : 5
    const seq = makeSequence(3)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'ready',
      readyEndsAt: now + READY_MS,
      players: players.map((p) => ({ ...p })),
      totalRounds,
      round: 1,
      sequence: seq,
      ...playbackTimes(seq, now + READY_MS),
      submissions: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      winnerId: null,
      walkover: false,
      notice: 'Get ready! Look at the TV.',
    }
  },

  dispatch(state: SimonState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<SimonState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'The game has finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }

    if (rawAction.type === 'next-round') {
      if (state.stage !== 'reveal') return { state, status: 'rejected', reason: 'Round still in progress.' }
      const nextRound = state.round + 1
      const nextSeq = [...state.sequence, makeSequence(1)[0]!]
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: nextRound,
          sequence: nextSeq,
          stage: 'playback',
          ...playbackTimes(nextSeq, now),
          submissions: {},
          notice: `Round ${nextRound}: watch ${nextSeq.length} pads!`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type !== 'submit' || state.stage === 'reveal' || (state.stage !== 'input' && now < state.playbackEndsAt)) {
      return { state, status: 'rejected', reason: 'Submissions are closed right now.' }
    }
    if (state.submissions[actorId]) {
      return { state, status: 'rejected', reason: 'You already submitted this round.' }
    }
    const rawTaps = rawAction.taps
    if (!Array.isArray(rawTaps) || rawTaps.length > state.sequence.length + 2 || !rawTaps.every((v) => v === 0 || v === 1 || v === 2 || v === 3)) {
      return { state, status: 'rejected', reason: 'Invalid pad sequence.' }
    }
    const taps = rawTaps as SimonPad[]
    const correctRun = scoreOpeningRun(state.sequence, taps)
    const points = correctRun * 10
    const submissions = { ...state.submissions, [actorId]: { taps, correctRun, points } }
    const scores = { ...state.scores, [actorId]: (state.scores[actorId] ?? 0) + points }
    const everyoneDone = state.players.every((p) => submissions[p.id] !== undefined)
    if (!everyoneDone) {
      return { state: { ...state, version: state.version + 1, stage: 'input', submissions, scores }, status: 'accepted', reason: null }
    }
    return { state: settleSimon({ ...state, version: state.version + 1, submissions, scores }), status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing') return { state, changed: false }
    if (state.stage === 'ready' && now >= state.readyEndsAt) {
      return {
        state: {
          ...state,
          version: state.version + 1,
          stage: 'playback',
          ...playbackTimes(state.sequence, now),
          notice: 'Watch the pads light up on the TV!',
        },
        changed: true,
      }
    }
    if (state.stage === 'playback' && now >= state.playbackEndsAt) {
      return { state: { ...state, version: state.version + 1, stage: 'input', notice: 'Your turn! Repeat the pattern on your phone.' }, changed: true }
    }
    if (state.stage === 'input' && state.turnDeadline !== null && now >= state.turnDeadline) {
      return { state: settleSimon({ ...state, version: state.version + 1 }), changed: true }
    }
    return { state, changed: false }
  },

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const scores = { ...state.scores }
    const submissions = { ...state.submissions }
    if (previousId in scores) { scores[nextId] = scores[previousId]!; delete scores[previousId] }
    if (previousId in submissions) { submissions[nextId] = submissions[previousId]!; delete submissions[previousId] }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      scores,
      submissions,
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

  getPlacements(state): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    return sorted.map((p) => {
      const pts = state.scores[p.id] ?? 0
      const placement = 1 + sorted.filter((o) => (state.scores[o.id] ?? 0) > pts).length
      return { playerId: p.id, placement, disqualified: false, points: pts }
    })
  },

  publicSnapshot(state): GenericPublicState {
    return {
      gameKey: 'simon-says',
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
        remainingMs: state.stage === 'ready' ? Math.max(0, state.readyEndsAt - Date.now()) : 0,
        // Phones receive this snapshot, so the pattern is left out before it plays and while they repeat it.
        sequence: state.stage === 'ready' || state.stage === 'input' ? [] : state.sequence,
        length: state.sequence.length,
        submittedIds: Object.keys(state.submissions),
        scores: state.scores,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}

function settleSimon(state: SimonState): SimonState {
  if (state.round >= state.totalRounds) {
    const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    const top = state.scores[sorted[0]!.id] ?? 0
    const winners = sorted.filter((p) => (state.scores[p.id] ?? 0) === top)
    return {
      ...state,
      stage: 'reveal',
      phase: 'finished',
      winnerId: winners.length === 1 ? winners[0]!.id : null,
      turnDeadline: null,
      notice: 'All rounds complete!',
    }
  }
  return { ...state, stage: 'reveal', turnDeadline: null, notice: 'Round complete!' }
}
