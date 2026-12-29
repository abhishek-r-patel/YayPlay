import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { QUIZ_QUESTIONS } from './questions'
import type { TriviaPack, TriviaQuestion } from './questions'

export type QuizState = {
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
  questions: TriviaQuestion[]
  answers: Record<string, { choice: number; points: number }>
  scores: Record<string, number>
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function pickQuestions(pack: TriviaPack | 'mixed', kidsMode: boolean, count: number): TriviaQuestion[] {
  const pool = QUIZ_QUESTIONS.filter((q) => (pack === 'mixed' || q.pack === pack) && (!kidsMode || q.kidSafe))
  const list = [...pool]
  const rand = new Uint32Array(list.length)
  crypto.getRandomValues(rand)
  for (let i = list.length - 1; i > 0; i--) {
    const j = rand[i]! % (i + 1)
    const tmp = list[i]!
    list[i] = list[j]!
    list[j] = tmp
  }
  return list.slice(0, Math.min(count, list.length))
}

export const quizShowModule: GameModule<QuizState> = {
  id: 'quiz-show',
  name: 'Quiz Show',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): QuizState {
    if (players.length < 2 || players.length > 8) throw new Error('Quiz Show requires 2 to 8 players.')
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 3 || rawRounds === 5 || rawRounds === 7 || rawRounds === 10 ? rawRounds : 5
    const rawSec = Number(settings.roundSeconds)
    const roundSeconds = rawSec === 15 || rawSec === 20 || rawSec === 30 ? rawSec : 20
    const pack = settings.pack === 'general' || settings.pack === 'pop-tech' || settings.pack === 'science-geo' ? settings.pack : 'mixed'
    const kidsMode = settings.kidsMode === true
    const questions = pickQuestions(pack, kidsMode, totalRounds)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'question',
      players: players.map((p) => ({ ...p })),
      totalRounds: questions.length,
      roundSeconds,
      kidsMode,
      round: 1,
      roundStartedAt: now,
      turnDeadline: now + roundSeconds * 1000,
      questions,
      answers: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      winnerId: null,
      walkover: false,
      notice: 'Tap the correct answer fast for bonus points!',
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<QuizState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'The game has finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }

    if (rawAction.type === 'next-round') {
      if (state.stage !== 'reveal') return { state, status: 'rejected', reason: 'Question still open.' }
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: state.round + 1,
          stage: 'question',
          answers: {},
          roundStartedAt: now,
          turnDeadline: now + state.roundSeconds * 1000,
          notice: 'Next question!',
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type !== 'answer' || state.stage !== 'question') return { state, status: 'rejected', reason: 'Answers are closed.' }
    if (state.answers[actorId]) return { state, status: 'rejected', reason: 'Already answered.' }
    const choice = rawAction.choice
    if (choice !== 0 && choice !== 1 && choice !== 2 && choice !== 3) return { state, status: 'rejected', reason: 'Choose option 1–4.' }
    const q = state.questions[state.round - 1]!
    const sec = Math.max(0, Math.floor((now - state.roundStartedAt) / 1000))
    const points = choice === q.correctIndex ? 100 + Math.max(0, state.roundSeconds - sec) : 0
    const answers = { ...state.answers, [actorId]: { choice, points } }
    const scores = { ...state.scores, [actorId]: (state.scores[actorId] ?? 0) + points }
    if (!state.players.every((p) => answers[p.id] !== undefined)) {
      return { state: { ...state, version: state.version + 1, answers, scores }, status: 'accepted', reason: null }
    }
    return { state: settleQuiz({ ...state, version: state.version + 1, answers, scores }), status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.stage !== 'question' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    return { state: settleQuiz({ ...state, version: state.version + 1 }), changed: true }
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

  getPlacements(state): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    return sorted.map((p) => {
      const pts = state.scores[p.id] ?? 0
      const placement = 1 + sorted.filter((o) => (state.scores[o.id] ?? 0) > pts).length
      return { playerId: p.id, placement, disqualified: false, points: pts }
    })
  },

  publicSnapshot(state): GenericPublicState {
    const q = state.questions[state.round - 1]!
    return {
      gameKey: 'quiz-show',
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
        prompt: q.prompt,
        options: q.options,
        correctIndex: state.stage === 'reveal' ? q.correctIndex : null,
        answeredIds: Object.keys(state.answers),
        scores: state.scores,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}

function settleQuiz(state: QuizState): QuizState {
  const q = state.questions[state.round - 1]!
  const answer = q.options[q.correctIndex]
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
      notice: `Answer: ${answer}! Final results ready.`,
    }
  }
  return { ...state, stage: 'reveal', turnDeadline: null, notice: `Answer: ${answer}!` }
}
