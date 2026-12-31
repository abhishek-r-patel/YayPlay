import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type FibPrompt = { question: string; truth: string; kidSafe: boolean }
export const FIB_PROMPTS: ReadonlyArray<FibPrompt> = [
  { question: 'What is a group of flamingos called?', truth: 'Flamboyance', kidSafe: true },
  { question: 'Which country has the most natural lakes?', truth: 'Canada', kidSafe: true },
  { question: 'What color is a polar bear’s skin?', truth: 'Black', kidSafe: true },
  { question: 'How many hearts does an octopus have?', truth: 'Three', kidSafe: true },
  { question: 'Which fruit floats in water because it is 25% air?', truth: 'Apple', kidSafe: true },
  { question: 'What was the first vegetable planted in space?', truth: 'Potato', kidSafe: true },
  { question: 'Which planet spins backward on its axis?', truth: 'Venus', kidSafe: true },
  { question: 'What is the only mammal capable of true flight?', truth: 'Bat', kidSafe: true },
  { question: 'What color is hippo sweat often said to be?', truth: 'Reddish-orange', kidSafe: true },
  { question: 'Which country invented ice cream?', truth: 'China', kidSafe: true },
  { question: 'What is a baby puffin called?', truth: 'Puffling', kidSafe: true },
  { question: 'Which letter does not appear in any US state name?', truth: 'Q', kidSafe: true },
  { question: 'What food never spoils even after thousands of years?', truth: 'Honey', kidSafe: true },
  { question: 'How long is a day on Mercury in Earth days?', truth: '59', kidSafe: true },
  { question: 'Which bird is the only one that can fly backward?', truth: 'Hummingbird', kidSafe: true },
  { question: 'What animal sleeps with one eye open?', truth: 'Dolphin', kidSafe: true },
  { question: 'Which ocean is the smallest?', truth: 'Arctic', kidSafe: true },
  { question: 'What is the hardest natural substance on Earth?', truth: 'Diamond', kidSafe: true },
  { question: 'Which instrument has 88 keys?', truth: 'Piano', kidSafe: true },
  { question: 'What is a group of crows called?', truth: 'Murder', kidSafe: false },
]

export type FibChoice = { id: string; text: string; authorId: string | 'truth' }

export type FibState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: 'writing' | 'voting' | 'reveal'
  players: GamePlayer[]
  totalRounds: number
  kidsMode: boolean
  round: number
  turnDeadline: number | null
  prompts: FibPrompt[]
  fibs: Record<string, string>
  choices: FibChoice[]
  votes: Record<string, string>
  scores: Record<string, number>
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  const rand = new Uint32Array(arr.length)
  crypto.getRandomValues(rand)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand[i]! % (i + 1)
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr
}

export const fibFinderModule: GameModule<FibState> = {
  id: 'fib-finder',
  name: 'Fib Finder',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): FibState {
    if (players.length < 2 || players.length > 8) throw new Error('Fib Finder requires 2 to 8 players.')
    const rawRounds = Number(settings.rounds)
    const totalRounds = rawRounds === 3 || rawRounds === 5 || rawRounds === 7 || rawRounds === 10 ? rawRounds : 5
    const kidsMode = settings.kidsMode === true
    const prompts = shuffle(FIB_PROMPTS.filter((p) => !kidsMode || p.kidSafe)).slice(0, totalRounds)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'writing',
      players: players.map((p) => ({ ...p })),
      totalRounds: prompts.length,
      kidsMode,
      round: 1,
      turnDeadline: now + 45000,
      prompts,
      fibs: {},
      choices: [],
      votes: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      winnerId: null,
      walkover: false,
      notice: 'Write a convincing fake answer!',
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<FibState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (!state.players.some((p) => p.id === actorId)) return { state, status: 'rejected', reason: 'Not a player.' }

    if (rawAction.type === 'next-round') {
      if (state.stage !== 'reveal') return { state, status: 'rejected', reason: 'Wait for reveal.' }
      return {
        state: {
          ...state,
          version: state.version + 1,
          round: state.round + 1,
          stage: 'writing',
          fibs: {},
          choices: [],
          votes: {},
          turnDeadline: now + 45000,
          notice: 'Write a convincing fake answer!',
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'submit-fib' && state.stage === 'writing') {
      if (state.fibs[actorId]) return { state, status: 'rejected', reason: 'Already submitted a fib.' }
      const text = typeof rawAction.text === 'string' ? rawAction.text.trim().slice(0, 60) : ''
      const truth = state.prompts[state.round - 1]!.truth
      if (!text) return { state, status: 'rejected', reason: 'Enter a fib first.' }
      if (norm(text) === norm(truth)) return { state, status: 'rejected', reason: 'Too close! Write a fake answer, not the real one.' }
      const fibs = { ...state.fibs, [actorId]: text }
      if (!state.players.every((p) => fibs[p.id] !== undefined)) {
        return { state: { ...state, version: state.version + 1, fibs }, status: 'accepted', reason: null }
      }
      return { state: startVoting({ ...state, version: state.version + 1, fibs }, now), status: 'accepted', reason: null }
    }

    if (rawAction.type === 'vote' && state.stage === 'voting') {
      if (state.votes[actorId]) return { state, status: 'rejected', reason: 'Already voted.' }
      const choiceId = rawAction.choiceId
      const choice = state.choices.find((c) => c.id === choiceId)
      if (!choice) return { state, status: 'rejected', reason: 'Invalid choice.' }
      if (choice.authorId === actorId) return { state, status: 'rejected', reason: 'You cannot vote for your own fib.' }
      const votes = { ...state.votes, [actorId]: choice.id }
      if (!state.players.every((p) => votes[p.id] !== undefined)) {
        return { state: { ...state, version: state.version + 1, votes }, status: 'accepted', reason: null }
      }
      return { state: settleFib({ ...state, version: state.version + 1, votes }), status: 'accepted', reason: null }
    }

    return { state, status: 'rejected', reason: 'Invalid action.' }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    if (state.stage === 'writing') {
      return { state: startVoting({ ...state, version: state.version + 1 }, now), changed: true }
    }
    if (state.stage === 'voting') {
      return { state: settleFib({ ...state, version: state.version + 1 }), changed: true }
    }
    return { state, changed: false }
  },

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const scores = { ...state.scores }
    const fibs = { ...state.fibs }
    const votes = { ...state.votes }
    if (previousId in scores) { scores[nextId] = scores[previousId]!; delete scores[previousId] }
    if (previousId in fibs) { fibs[nextId] = fibs[previousId]!; delete fibs[previousId] }
    if (previousId in votes) { votes[nextId] = votes[previousId]!; delete votes[previousId] }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      scores,
      fibs,
      votes,
      choices: state.choices.map((c) => (c.authorId === previousId ? { ...c, authorId: nextId } : c)),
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
      gameKey: 'fib-finder',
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
        question: prompt.question,
        submittedIds: state.stage === 'writing' ? Object.keys(state.fibs) : Object.keys(state.votes),
        choices: state.stage === 'writing' ? [] : state.choices.map(({ id, text }) => ({ id, text })),
        truth: state.stage === 'reveal' ? prompt.truth : null,
        scores: state.scores,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}

function startVoting(state: FibState, now: number): FibState {
  const prompt = state.prompts[state.round - 1]!
  const items: Array<Omit<FibChoice, 'id'>> = [
    { text: prompt.truth, authorId: 'truth' },
    ...Object.entries(state.fibs).map(([authorId, text]) => ({ text, authorId })),
  ]
  // Ids are assigned after shuffling so phones cannot tell which choice is true.
  return {
    ...state,
    stage: 'voting',
    choices: shuffle(items).map((item, index) => ({ ...item, id: `choice-${index}` })),
    votes: {},
    turnDeadline: now + 30000,
    notice: 'Spot the truth! Vote for the real answer.',
  }
}

function settleFib(state: FibState): FibState {
  const scores = { ...state.scores }
  for (const [voterId, choiceId] of Object.entries(state.votes)) {
    const choice = state.choices.find((c) => c.id === choiceId)
    if (!choice) continue
    if (choice.authorId === 'truth') {
      scores[voterId] = (scores[voterId] ?? 0) + 10
    } else if (choice.authorId !== voterId) {
      scores[choice.authorId] = (scores[choice.authorId] ?? 0) + 10
    }
  }
  const truth = state.prompts[state.round - 1]!.truth
  if (state.round >= state.totalRounds) {
    const sorted = [...state.players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
    const top = scores[sorted[0]!.id] ?? 0
    const winners = sorted.filter((p) => (scores[p.id] ?? 0) === top)
    return {
      ...state,
      stage: 'reveal',
      phase: 'finished',
      scores,
      winnerId: winners.length === 1 ? winners[0]!.id : null,
      turnDeadline: null,
      notice: `Truth: ${truth}! Final scores are in.`,
    }
  }
  return { ...state, stage: 'reveal', scores, turnDeadline: null, notice: `Truth: ${truth}!` }
}
