import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type ClashColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange'
export const CLASH_COLORS: ReadonlyArray<{ id: ClashColor; label: string; shape: string; hex: string }> = [
  { id: 'red', label: 'Red', shape: '●', hex: '#d4474d' },
  { id: 'blue', label: 'Blue', shape: '◆', hex: '#1f5796' },
  { id: 'green', label: 'Green', shape: '■', hex: '#1e6d61' },
  { id: 'yellow', label: 'Yellow', shape: '▲', hex: '#d9a441' },
  { id: 'purple', label: 'Purple', shape: '★', hex: '#7b4ca0' },
  { id: 'orange', label: 'Orange', shape: '⬟', hex: '#d97236' },
]

export type ClashPrompt = { word: ClashColor; ink: ClashColor; optionCount: 4 | 6 }

export type ColourClashState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: 'question' | 'reveal'
  players: GamePlayer[]
  totalRounds: number
  roundSeconds: number
  kidsMode: boolean
  round: number
  roundStartedAt: number
  turnDeadline: number | null
  prompts: ClashPrompt[]
  answers: Record<string, { choice: ClashColor; points: number; seconds: number }>
  scores: Record<string, number>
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function generatePrompts(totalRounds: number): ClashPrompt[] {
  const rand = new Uint32Array(totalRounds * 2)
  crypto.getRandomValues(rand)
  return Array.from({ length: totalRounds }, (_, i) => {
    const roundNum = i + 1
    const optionCount: 4 | 6 = roundNum >= 4 ? 6 : 4
    const wordIdx = rand[i * 2]! % optionCount
    let inkIdx = rand[i * 2 + 1]! % optionCount
    if (inkIdx === wordIdx) inkIdx = (inkIdx + 1) % optionCount
    return {
      word: CLASH_COLORS[wordIdx]!.id,
      ink: CLASH_COLORS[inkIdx]!.id,
      optionCount,
    }
  })
}

export function scoreClash(correct: boolean, secondsTaken: number, kidsMode: boolean): number {
  if (!correct) return kidsMode ? 0 : -25
  return Math.max(25, 100 - 3 * Math.max(0, Math.floor(secondsTaken)))
}

function rankScores(players: GamePlayer[], scores: Record<string, number>): GamePlacement[] {
  const sorted = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
  return sorted.map((p) => {
    const pts = scores[p.id] ?? 0
    const placement = 1 + sorted.filter((o) => (scores[o.id] ?? 0) > pts).length
    return { playerId: p.id, placement, disqualified: false, points: Math.max(0, pts) }
  })
}

export const colourClashModule: GameModule<ColourClashState> = {
  id: 'colour-clash',
  name: 'Colour Clash',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): ColourClashState {
    if (players.length < 2 || players.length > 8) throw new Error('Colour Clash requires 2 to 8 players.')
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 3 || rawRounds === 5 || rawRounds === 7 || rawRounds === 10 ? rawRounds : 5
    const rawSec = Number(settings.roundSeconds)
    const roundSeconds = rawSec === 10 || rawSec === 15 || rawSec === 20 ? rawSec : 15
    const kidsMode = settings.kidsMode === true
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'question',
      players: players.map((p) => ({ ...p })),
      totalRounds,
      roundSeconds,
      kidsMode,
      round: 1,
      roundStartedAt: now,
      turnDeadline: now + roundSeconds * 1000,
      prompts: generatePrompts(totalRounds),
      answers: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      winnerId: null,
      walkover: false,
      notice: 'Tap the colour of the INK — ignore the word!',
    }
  },

  dispatch(state: ColourClashState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<ColourClashState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'The game has finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }

    if (rawAction.type === 'next-round') {
      if (state.stage !== 'reveal') return { state, status: 'rejected', reason: 'Wait for the round to settle.' }
      const nextRound = state.round + 1
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: nextRound,
          stage: 'question',
          answers: {},
          roundStartedAt: now,
          turnDeadline: now + state.roundSeconds * 1000,
          notice: nextRound >= 4 ? '6 colours active! Tap the INK colour.' : 'Tap the colour of the INK!',
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type !== 'answer' || state.stage !== 'question') {
      return { state, status: 'rejected', reason: 'Answers are closed right now.' }
    }
    if (state.answers[actorId]) {
      return { state, status: 'rejected', reason: 'You already answered this round.' }
    }
    const prompt = state.prompts[state.round - 1]!
    const allowed = CLASH_COLORS.slice(0, prompt.optionCount).map((c) => c.id)
    const choice = rawAction.choice
    if (typeof choice !== 'string' || !allowed.includes(choice as ClashColor)) {
      return { state, status: 'rejected', reason: 'Invalid colour choice.' }
    }
    const sec = Math.max(0, (now - state.roundStartedAt) / 1000)
    const pts = scoreClash(choice === prompt.ink, sec, state.kidsMode)
    const answers = { ...state.answers, [actorId]: { choice: choice as ClashColor, points: pts, seconds: Math.round(sec * 10) / 10 } }
    const scores = { ...state.scores, [actorId]: (state.scores[actorId] ?? 0) + pts }

    const everyoneAnswered = state.players.every((p) => answers[p.id] !== undefined)
    if (!everyoneAnswered) {
      return {
        state: { ...state, version: state.version + 1, answers, scores },
        status: 'accepted',
        reason: null,
      }
    }
    return { state: settleRound({ ...state, version: state.version + 1, answers, scores }), status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.stage !== 'question' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    return { state: settleRound({ ...state, version: state.version + 1 }), changed: true }
  },

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const scores = { ...state.scores }
    const answers = { ...state.answers }
    if (previousId in scores) { scores[nextId] = scores[previousId]!; delete scores[previousId] }
    if (previousId in answers) { answers[nextId] = answers[previousId]!; delete answers[previousId] }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      scores,
      answers,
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
  getPlacements: (s) => rankScores(s.players, s.scores),

  publicSnapshot(state): GenericPublicState {
    const prompt = state.prompts[state.round - 1]!
    return {
      gameKey: 'colour-clash',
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
        prompt,
        answeredIds: Object.keys(state.answers),
        reveal: state.stage === 'reveal' ? state.answers : null,
        scores: state.scores,
        kidsMode: state.kidsMode,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}

function settleRound(state: ColourClashState): ColourClashState {
  const prompt = state.prompts[state.round - 1]!
  const inkLabel = CLASH_COLORS.find((c) => c.id === prompt.ink)?.label ?? prompt.ink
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
      notice: `Correct ink was ${inkLabel}! Match finished.`,
    }
  }
  return {
    ...state,
    stage: 'reveal',
    turnDeadline: null,
    notice: `Correct ink was ${inkLabel}!`,
  }
}
