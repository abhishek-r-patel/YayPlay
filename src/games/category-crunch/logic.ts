import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { answerKey, listedWord } from '../wordLists'
import { judge, parseReviewAction, REVIEW_MS } from '../wordReview'
import type { ReviewItem } from '../wordReview'

export type CrunchPrompt = { category: string; letter: string; kidSafe: boolean }
export const CRUNCH_PROMPTS: ReadonlyArray<CrunchPrompt> = [
  { category: 'Animals', letter: 'A', kidSafe: true },
  { category: 'Fruits', letter: 'B', kidSafe: true },
  { category: 'Colors', letter: 'G', kidSafe: true },
  { category: 'Sports', letter: 'S', kidSafe: true },
  { category: 'Foods', letter: 'C', kidSafe: true },
  { category: 'Countries', letter: 'I', kidSafe: true },
  { category: 'Cities', letter: 'M', kidSafe: true },
  { category: 'Jobs', letter: 'T', kidSafe: true },
  { category: 'Vehicles', letter: 'B', kidSafe: true },
  { category: 'Musical instruments', letter: 'P', kidSafe: true },
  { category: 'Weather words', letter: 'S', kidSafe: true },
  { category: 'Clothing', letter: 'J', kidSafe: true },
  { category: 'Kitchen items', letter: 'P', kidSafe: true },
  { category: 'Body parts', letter: 'E', kidSafe: true },
  { category: 'Hobbies', letter: 'D', kidSafe: true },
  { category: 'Vegetables', letter: 'C', kidSafe: true },
  { category: 'Desserts', letter: 'I', kidSafe: true },
  { category: 'Drinks', letter: 'L', kidSafe: true },
  { category: 'Animals', letter: 'D', kidSafe: true },
  { category: 'Fruits', letter: 'P', kidSafe: true },
  { category: 'School subjects', letter: 'M', kidSafe: true },
  { category: 'Tools', letter: 'H', kidSafe: true },
  { category: 'Flowers', letter: 'R', kidSafe: true },
  { category: 'Toys', letter: 'B', kidSafe: true },
  { category: 'Books or stories', letter: 'H', kidSafe: true },
  { category: 'Movies or shows', letter: 'S', kidSafe: false },
  { category: 'Famous brands', letter: 'A', kidSafe: false },
  { category: 'Space words', letter: 'M', kidSafe: true },
  { category: 'Ocean creatures', letter: 'S', kidSafe: true },
  { category: 'Board games', letter: 'C', kidSafe: true },
  { category: 'Vacation spots', letter: 'P', kidSafe: true },
  { category: 'Cartoon characters', letter: 'S', kidSafe: true },
]

export type CrunchState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: 'answering' | 'review' | 'reveal'
  review?: ReviewItem[]
  players: GamePlayer[]
  totalRounds: number
  roundSeconds: number
  kidsMode: boolean
  round: number
  turnDeadline: number | null
  prompts: CrunchPrompt[]
  answers: Record<string, string>
  lastPoints: Record<string, number>
  scores: Record<string, number>
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function pickPrompts(kidsMode: boolean, count: number): CrunchPrompt[] {
  const pool = [...CRUNCH_PROMPTS.filter((p) => !kidsMode || p.kidSafe)]
  const rand = new Uint32Array(pool.length)
  crypto.getRandomValues(rand)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rand[i]! % (i + 1)
    const tmp = pool[i]!
    pool[i] = pool[j]!
    pool[j] = tmp
  }
  return pool.slice(0, Math.min(count, pool.length))
}

export function scoreCrunch(answers: Record<string, string>, { category, letter }: { category: string; letter: string }): {
  delta: Record<string, number>
  unlisted: ReviewItem[]
} {
  const freq = new Map<string, number>()
  for (const val of Object.values(answers)) {
    const k = answerKey(category, letter, val)
    if (k) freq.set(k, (freq.get(k) ?? 0) + 1)
  }
  const delta: Record<string, number> = {}
  const unlisted: ReviewItem[] = []
  for (const [id, word] of Object.entries(answers)) {
    const unique = freq.get(answerKey(category, letter, word)) === 1
    const listed = listedWord(category, letter, word) !== null
    delta[id] = unique && listed ? 10 : 0
    if (unique && !listed) unlisted.push({ playerId: id, word, accepted: false })
  }
  return { delta, unlisted }
}

const REVEAL_MS = 12_000

function isValidCrunchAnswer(word: string, requiredLetter: string): boolean {
  if (word.length < 2) return false
  if (!word.toLowerCase().startsWith(requiredLetter)) return false
  if (!/^[a-zA-Z][a-zA-Z\s'-]*$/.test(word)) return false
  const letters = word.toLowerCase().replace(/[^a-z]/g, '')
  if (letters.length < 2) return false
  if (new Set(letters).size === 1) return false
  return true
}

function settleCrunch(state: CrunchState, now: number): CrunchState {
  const { unlisted } = scoreCrunch(state.answers, state.prompts[state.round - 1]!)
  if (unlisted.length === 0) return finishCrunch(state, now)
  return {
    ...state,
    stage: 'review',
    review: unlisted,
    turnDeadline: now + REVIEW_MS,
    notice: 'The host is checking words that are not on the list.',
  }
}

function finishCrunch(state: CrunchState, now: number): CrunchState {
  const { delta } = scoreCrunch(state.answers, state.prompts[state.round - 1]!)
  for (const item of state.review ?? []) {
    if (item.accepted) delta[item.playerId] = 10
  }
  const scores = { ...state.scores }
  for (const p of state.players) {
    scores[p.id] = (scores[p.id] ?? 0) + (delta[p.id] ?? 0)
  }
  if (state.round >= state.totalRounds) {
    const sorted = [...state.players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
    const top = scores[sorted[0]!.id] ?? 0
    const winners = sorted.filter((p) => (scores[p.id] ?? 0) === top)
    return {
      ...state,
      stage: 'reveal',
      review: [],
      phase: 'finished',
      scores,
      lastPoints: delta,
      winnerId: winners.length === 1 ? winners[0]!.id : null,
      turnDeadline: null,
      notice: 'Match finished! Unique answers scored +10.',
    }
  }
  return {
    ...state,
    stage: 'reveal',
    review: [],
    scores,
    lastPoints: delta,
    turnDeadline: now + REVEAL_MS,
    notice: 'Round settled! Unique answers earned +10.',
  }
}

export const categoryCrunchModule: GameModule<CrunchState> = {
  id: 'category-crunch',
  name: 'Category Crunch',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): CrunchState {
    if (players.length < 2 || players.length > 8) throw new Error('Category Crunch requires 2 to 8 players.')
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 3 || rawRounds === 5 || rawRounds === 7 || rawRounds === 10 ? rawRounds : 5
    const rawSec = Number(settings.roundSeconds)
    const roundSeconds = rawSec === 15 || rawSec === 20 || rawSec === 30 ? rawSec : 20
    const kidsMode = settings.kidsMode === true
    const prompts = pickPrompts(kidsMode, totalRounds)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'answering',
      players: players.map((p) => ({ ...p })),
      totalRounds: prompts.length,
      roundSeconds,
      kidsMode,
      round: 1,
      turnDeadline: now + roundSeconds * 1000,
      prompts,
      answers: {},
      lastPoints: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      winnerId: null,
      walkover: false,
      notice: `One unique answer starting with ${prompts[0]!.letter}!`,
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<CrunchState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }

    if (rawAction.type === 'next-round') {
      if (state.stage !== 'reveal') return { state, status: 'rejected', reason: 'Round still open.' }
      const nextRound = state.round + 1
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: nextRound,
          stage: 'answering',
          answers: {},
          lastPoints: {},
          turnDeadline: now + state.roundSeconds * 1000,
          notice: `One unique answer starting with ${state.prompts[nextRound - 1]!.letter}!`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'submit' && state.stage === 'answering') {
      if (state.answers[actorId] !== undefined) return { state, status: 'rejected', reason: 'Already answered this round.' }
      const word = typeof rawAction.answer === 'string' ? rawAction.answer.trim().slice(0, 40) : ''
      const letter = state.prompts[state.round - 1]!.letter.toLowerCase()
      if (!isValidCrunchAnswer(word, letter)) {
        return { state, status: 'rejected', reason: `Enter a real word starting with ${letter.toUpperCase()}.` }
      }
      const answers = { ...state.answers, [actorId]: word }
      if (!state.players.every((p) => answers[p.id] !== undefined)) {
        return { state: { ...state, version: state.version + 1, answers }, status: 'accepted', reason: null }
      }
      return { state: settleCrunch({ ...state, version: state.version + 1, answers }, now), status: 'accepted', reason: null }
    }

    return { state, status: 'rejected', reason: 'Invalid action.' }
  },

  hostAction(state, rawAction, now) {
    const action = state.phase === 'playing' && state.stage === 'review' ? parseReviewAction(rawAction, state.review!.length) : null
    if (!action) return { state, status: 'rejected', reason: 'There is nothing to check.' }
    const next = { ...state, version: state.version + 1 }
    return {
      state: action.type === 'confirm' ? finishCrunch(next, now) : { ...next, review: judge(state.review!, action) },
      status: 'accepted',
      reason: null,
    }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    if (state.stage !== 'reveal') {
      const next = { ...state, version: state.version + 1 }
      return { state: state.stage === 'review' ? finishCrunch(next, now) : settleCrunch(next, now), changed: true }
    }
    const nextRound = state.round + 1
    return {
      state: {
        ...state,
        version: state.version + 1,
        round: nextRound,
        stage: 'answering',
        answers: {},
        lastPoints: {},
        turnDeadline: now + state.roundSeconds * 1000,
        notice: `One unique answer starting with ${state.prompts[nextRound - 1]!.letter}!`,
      },
      changed: true,
    }
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const scores = { ...state.scores }
    const answers = { ...state.answers }
    const lastPoints = { ...state.lastPoints }
    if (previousId in scores) { scores[nextId] = scores[previousId]!; delete scores[previousId] }
    if (previousId in answers) { answers[nextId] = answers[previousId]!; delete answers[previousId] }
    if (previousId in lastPoints) { lastPoints[nextId] = lastPoints[previousId]!; delete lastPoints[previousId] }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      scores,
      answers,
      lastPoints,
      review: state.review?.map((item) => (item.playerId === previousId ? { ...item, playerId: nextId } : item)),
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
    const prompt = state.prompts[state.round - 1]!
    return {
      gameKey: 'category-crunch',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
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
        lastPoints: state.stage === 'reveal' ? state.lastPoints : null,
        review: state.stage === 'review' ? state.review : null,
        scores: state.scores,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
