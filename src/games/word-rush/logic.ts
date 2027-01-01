import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { answerKey, listedWord } from '../wordLists'
import { judge, parseReviewAction, REVIEW_MS } from '../wordReview'
import type { ReviewItem } from '../wordReview'

export type WordPrompt = { category: string; letter: string; kidSafe: boolean }
export const WORD_RUSH_PROMPTS: ReadonlyArray<WordPrompt> = [
  { category: 'Animals', letter: 'C', kidSafe: true },
  { category: 'Fruits', letter: 'M', kidSafe: true },
  { category: 'Countries', letter: 'S', kidSafe: true },
  { category: 'Sports', letter: 'B', kidSafe: true },
  { category: 'Foods', letter: 'P', kidSafe: true },
  { category: 'Colors', letter: 'B', kidSafe: true },
  { category: 'Things in a kitchen', letter: 'S', kidSafe: true },
  { category: 'Jobs', letter: 'D', kidSafe: true },
  { category: 'Movies or shows', letter: 'T', kidSafe: false },
  { category: 'Cities', letter: 'L', kidSafe: true },
  { category: 'Musical instruments', letter: 'G', kidSafe: true },
  { category: 'Weather words', letter: 'R', kidSafe: true },
  { category: 'Vehicles', letter: 'T', kidSafe: true },
  { category: 'Clothing', letter: 'S', kidSafe: true },
  { category: 'Animals', letter: 'E', kidSafe: true },
  { category: 'Hobbies', letter: 'P', kidSafe: true },
]

export type WordRushState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: 'typing' | 'review' | 'reveal'
  /** The words the host is judging now; `reviewed` and `reviewQueue` hold the other pages. */
  review?: ReviewItem[]
  reviewed?: ReviewItem[]
  reviewQueue?: ReviewItem[]
  players: GamePlayer[]
  totalRounds: number
  roundSeconds: number
  kidsMode: boolean
  round: number
  turnDeadline: number | null
  prompts: WordPrompt[]
  submissions: Record<string, string[]>
  done?: string[]
  lastUnique: Record<string, string[]>
  scores: Record<string, number>
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function pickPrompts(kidsMode: boolean, count: number): WordPrompt[] {
  const pool = [...WORD_RUSH_PROMPTS.filter((p) => !kidsMode || p.kidSafe)]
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

// Both limits keep the shared screen's update within the 8 KB message size.
const MAX_WORDS = 20
const REVIEW_PAGE = 40

export function normalizeWord(word: string): string {
  return word.trim().toLowerCase()
}

export function scoreWordRush(submissions: Record<string, string[]>, { category, letter }: { category: string; letter: string }): {
  unique: Record<string, string[]>
  delta: Record<string, number>
  unlisted: ReviewItem[]
} {
  const target = letter.toLowerCase()
  const freq = new Map<string, number>()
  const cleaned: Record<string, Map<string, string>> = {}
  for (const [id, words] of Object.entries(submissions)) {
    const mine = new Map(words.map(normalizeWord)
      .filter((w) => w.length > 0 && w.startsWith(target))
      .map((w) => [answerKey(category, letter, w), w]))
    cleaned[id] = mine
    for (const key of mine.keys()) freq.set(key, (freq.get(key) ?? 0) + 1)
  }
  const unique: Record<string, string[]> = {}
  const delta: Record<string, number> = {}
  const unlisted: ReviewItem[] = []
  for (const [id, words] of Object.entries(cleaned)) {
    const scoring = [...words].filter(([key]) => freq.get(key) === 1).map(([, word]) => word)
    unique[id] = scoring.filter((w) => listedWord(category, letter, w) !== null)
    delta[id] = unique[id]!.length * 100
    unlisted.push(...scoring.filter((w) => listedWord(category, letter, w) === null)
      .map((word) => ({ playerId: id, word, accepted: false })))
  }
  return { unique, delta, unlisted }
}

export const wordRushModule: GameModule<WordRushState> = {
  id: 'word-rush',
  name: 'Word Rush',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): WordRushState {
    if (players.length < 2 || players.length > 8) throw new Error('Word Rush requires 2 to 8 players.')
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 3 || rawRounds === 5 || rawRounds === 7 || rawRounds === 10 ? rawRounds : 5
    const rawSec = Number(settings.roundSeconds)
    const roundSeconds = rawSec === 30 || rawSec === 45 || rawSec === 60 || rawSec === 90 ? rawSec : 60
    const kidsMode = settings.kidsMode === true
    const prompts = pickPrompts(kidsMode, totalRounds)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'typing',
      players: players.map((p) => ({ ...p })),
      totalRounds: prompts.length,
      roundSeconds,
      kidsMode,
      round: 1,
      turnDeadline: now + roundSeconds * 1000,
      prompts,
      submissions: {},
      lastUnique: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      winnerId: null,
      walkover: false,
      notice: `Type unique words starting with ${prompts[0]!.letter}!`,
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<WordRushState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'The game has finished.' }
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
          stage: 'typing',
          submissions: {},
          done: [],
          lastUnique: {},
          turnDeadline: now + state.roundSeconds * 1000,
          notice: `Type unique words starting with ${state.prompts[nextRound - 1]!.letter}!`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'add-word' && state.stage === 'typing') {
      const rawWord = typeof rawAction.word === 'string' ? normalizeWord(rawAction.word) : ''
      const letter = state.prompts[state.round - 1]!.letter.toLowerCase()
      if (!rawWord || rawWord.length > 32 || !/^[a-z]+$/.test(rawWord) || !rawWord.startsWith(letter)) {
        return { state, status: 'rejected', reason: `Enter letters only (max 32) starting with ${letter.toUpperCase()}.` }
      }
      const existing = state.submissions[actorId] ?? []
      if (existing.includes(rawWord)) {
        return { state, status: 'rejected', reason: 'You already submitted that word.' }
      }
      if (existing.length >= MAX_WORDS) {
        return { state, status: 'rejected', reason: `That is ${MAX_WORDS} words, the most for one round.` }
      }
      return {
        state: {
          ...state,
          version: state.version + 1,
          submissions: { ...state.submissions, [actorId]: [...existing, rawWord] },
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'finish-round' && state.stage === 'typing') {
      // One player finishing must not cut off the others' time.
      const done = [...new Set([...(state.done ?? []), actorId])]
      const next = { ...state, version: state.version + 1, done }
      const everyoneDone = state.players.every((p) => !p.connected || done.includes(p.id))
      return { state: everyoneDone ? settleWordRush(next, now) : next, status: 'accepted', reason: null }
    }

    return { state, status: 'rejected', reason: 'Invalid action.' }
  },

  hostAction(state, rawAction, now) {
    const action = state.phase === 'playing' && state.stage === 'review' ? parseReviewAction(rawAction, state.review!.length) : null
    if (!action) return { state, status: 'rejected', reason: 'There is nothing to check.' }
    const next = { ...state, version: state.version + 1 }
    return {
      state: action.type === 'confirm' ? nextReviewPage(next, now) : { ...next, review: judge(state.review!, action) },
      status: 'accepted',
      reason: null,
    }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.stage === 'reveal' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const next = { ...state, version: state.version + 1 }
    return { state: state.stage === 'review' ? nextReviewPage(next, now) : settleWordRush(next, now), changed: true }
  },

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const scores = { ...state.scores }
    const subs = { ...state.submissions }
    if (previousId in scores) { scores[nextId] = scores[previousId]!; delete scores[previousId] }
    if (previousId in subs) { subs[nextId] = subs[previousId]!; delete subs[previousId] }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      scores,
      submissions: subs,
      done: state.done?.map((id) => (id === previousId ? nextId : id)),
      review: state.review?.map((item) => (item.playerId === previousId ? { ...item, playerId: nextId } : item)),
      reviewed: state.reviewed?.map((item) => (item.playerId === previousId ? { ...item, playerId: nextId } : item)),
      reviewQueue: state.reviewQueue?.map((item) => (item.playerId === previousId ? { ...item, playerId: nextId } : item)),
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
      gameKey: 'word-rush',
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
        wordCounts: Object.fromEntries(state.players.map((p) => [p.id, (state.submissions[p.id] ?? []).length])),
        revealUnique: state.stage === 'reveal' ? state.lastUnique : null,
        review: state.stage === 'review' ? state.review : null,
        moreToCheck: (state.reviewQueue?.length ?? 0) > 0,
        doneIds: state.done ?? [],
        scores: state.scores,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}

function settleWordRush(state: WordRushState, now: number): WordRushState {
  const { unlisted } = scoreWordRush(state.submissions, state.prompts[state.round - 1]!)
  if (unlisted.length === 0) return finishWordRush(state)
  return {
    ...state,
    stage: 'review',
    review: unlisted.slice(0, REVIEW_PAGE),
    reviewed: [],
    reviewQueue: unlisted.slice(REVIEW_PAGE),
    turnDeadline: now + REVIEW_MS,
    notice: 'The host is checking words that are not on the list.',
  }
}

function nextReviewPage(state: WordRushState, now: number): WordRushState {
  const queue = state.reviewQueue ?? []
  if (queue.length === 0) return finishWordRush(state)
  return {
    ...state,
    review: queue.slice(0, REVIEW_PAGE),
    reviewed: [...(state.reviewed ?? []), ...state.review!],
    reviewQueue: queue.slice(REVIEW_PAGE),
    turnDeadline: now + REVIEW_MS,
    notice: 'More words to check.',
  }
}

function finishWordRush(state: WordRushState): WordRushState {
  const { unique, delta } = scoreWordRush(state.submissions, state.prompts[state.round - 1]!)
  for (const item of [...(state.reviewed ?? []), ...(state.review ?? [])]) {
    if (!item.accepted) continue
    unique[item.playerId] = [...(unique[item.playerId] ?? []), item.word]
    delta[item.playerId] = (delta[item.playerId] ?? 0) + 100
  }
  const scores = { ...state.scores }
  for (const p of state.players) {
    scores[p.id] = (scores[p.id] ?? 0) + (delta[p.id] ?? 0)
  }
  // The checked words belong to this round only.
  const done = { ...state, review: [], reviewed: [], reviewQueue: [] }
  if (state.round >= state.totalRounds) {
    const sorted = [...state.players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
    const top = scores[sorted[0]!.id] ?? 0
    const winners = sorted.filter((p) => (scores[p.id] ?? 0) === top)
    return {
      ...done,
      stage: 'reveal',
      phase: 'finished',
      scores,
      lastUnique: unique,
      winnerId: winners.length === 1 ? winners[0]!.id : null,
      turnDeadline: null,
      notice: 'Time up! Final Word Rush scores locked in.',
    }
  }
  return { ...done, stage: 'reveal', scores, lastUnique: unique, turnDeadline: null, notice: 'Unique answers scored (+100 each)!' }
}
