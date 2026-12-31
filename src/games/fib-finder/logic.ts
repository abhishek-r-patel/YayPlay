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
  { question: 'How many Earth days does Mercury take to spin once on its axis?', truth: '59', kidSafe: true },
  { question: 'Which bird is the only one that can fly backward?', truth: 'Hummingbird', kidSafe: true },
  { question: 'What animal sleeps with one eye open?', truth: 'Dolphin', kidSafe: true },
  { question: 'Which ocean is the smallest?', truth: 'Arctic', kidSafe: true },
  { question: 'What is the hardest natural substance on Earth?', truth: 'Diamond', kidSafe: true },
  { question: 'Which instrument has 88 keys?', truth: 'Piano', kidSafe: true },
  { question: 'What is a group of crows called?', truth: 'Murder', kidSafe: false },
  { question: 'What is a group of owls called?', truth: 'Parliament', kidSafe: true },
  { question: 'What is a group of jellyfish often called?', truth: 'Smack', kidSafe: true },
  { question: 'What is a group of porcupines called?', truth: 'Prickle', kidSafe: true },
  { question: 'What is a group of giraffes often called?', truth: 'Tower', kidSafe: true },
  { question: 'What is a group of rhinoceroses called?', truth: 'Crash', kidSafe: true },
  { question: 'What is a group of zebras often called?', truth: 'Dazzle', kidSafe: true },
  { question: 'What is a group of frogs called?', truth: 'Army', kidSafe: true },
  { question: 'What is a group of ravens called?', truth: 'Unkindness', kidSafe: true },
  { question: 'What is a group of pugs playfully called?', truth: 'Grumble', kidSafe: true },
  { question: 'What is a baby echidna called?', truth: 'Puggle', kidSafe: true },
  { question: 'What is a baby rabbit called?', truth: 'Kit', kidSafe: true },
  { question: 'What is a baby swan called?', truth: 'Cygnet', kidSafe: true },
  { question: 'What is a baby eel called?', truth: 'Elver', kidSafe: true },
  { question: 'What is a baby hedgehog called?', truth: 'Hoglet', kidSafe: true },
  { question: 'What is a baby kangaroo called?', truth: 'Joey', kidSafe: true },
  { question: 'What is the dot over a lowercase “i” or “j” called?', truth: 'Tittle', kidSafe: true },
  { question: 'What is the plastic tip on a shoelace called?', truth: 'Aglet', kidSafe: true },
  { question: 'What is the smell of rain on dry ground called?', truth: 'Petrichor', kidSafe: true },
  { question: 'What is the space between your eyebrows called?', truth: 'Glabella', kidSafe: true },
  { question: 'What is the pale half-moon shape at the base of a nail called?', truth: 'Lunula', kidSafe: true },
  { question: 'What is the groove between your nose and upper lip called?', truth: 'Philtrum', kidSafe: true },
  { question: 'What is the “#” symbol formally nicknamed?', truth: 'Octothorpe', kidSafe: true },
  { question: 'What is the wire cage holding a champagne cork called?', truth: 'Muselet', kidSafe: false },
  { question: 'What is the metal band holding an eraser on a pencil called?', truth: 'Ferrule', kidSafe: true },
  { question: 'What is the fear of long words jokingly called? (Starts with “Hippo…”)', truth: 'Hippopotomonstrosesquippedaliophobia', kidSafe: false },
  { question: 'What is the day after tomorrow called in one old English word?', truth: 'Overmorrow', kidSafe: true },
  { question: 'What is a sentence that uses every letter of the alphabet called?', truth: 'Pangram', kidSafe: true },
  { question: 'What is the rumbling sound of a stomach called?', truth: 'Borborygmus', kidSafe: true },
  { question: 'What is the medical name for a brain freeze?', truth: 'Sphenopalatine ganglioneuralgia', kidSafe: false },
  { question: 'What is the little flap of cartilage in front of your ear canal called?', truth: 'Tragus', kidSafe: true },
  { question: 'What is the name of the “&” symbol?', truth: 'Ampersand', kidSafe: true },
  { question: 'What animal’s fingerprints look remarkably like human ones?', truth: 'Koala', kidSafe: true },
  { question: 'Which animal is known for producing cube-shaped droppings?', truth: 'Wombat', kidSafe: true },
  { question: 'What is a baby porcupine called?', truth: 'Porcupette', kidSafe: true },
  { question: 'What color is a giraffe’s tongue mostly described as?', truth: 'Purple', kidSafe: true },
  { question: 'What color is the blood of a horseshoe crab?', truth: 'Blue', kidSafe: true },
  { question: 'Which sea animal holds hands, or paws, while sleeping?', truth: 'Sea otter', kidSafe: true },
  { question: 'Which animal’s male carries and gives birth to the young?', truth: 'Seahorse', kidSafe: true },
  { question: 'How many stomach compartments does a cow have?', truth: 'Four', kidSafe: true },
  { question: 'Which insect can taste with its feet and starts life as a caterpillar?', truth: 'Butterfly', kidSafe: true },
  { question: 'Which bird makes the longest known yearly migration?', truth: 'Arctic tern', kidSafe: true },
  { question: 'What is the largest living bird?', truth: 'Ostrich', kidSafe: true },
  { question: 'What is the smallest living bird?', truth: 'Bee hummingbird', kidSafe: true },
  { question: 'What is the largest species of fish?', truth: 'Whale shark', kidSafe: true },
  { question: 'Which mammal lays eggs and has a duck-like bill?', truth: 'Platypus', kidSafe: true },
  { question: 'What do you call the fear of the number 13?', truth: 'Triskaidekaphobia', kidSafe: false },
  { question: 'Which fruit has its seeds on the outside?', truth: 'Strawberry', kidSafe: true },
  { question: 'Which fruit was once known as the Chinese gooseberry?', truth: 'Kiwi', kidSafe: true },
  { question: 'Which spice is made from the bark of a tree?', truth: 'Cinnamon', kidSafe: true },
  { question: 'Which vegetable was once mostly purple before orange became common?', truth: 'Carrot', kidSafe: true },
  { question: 'Vanilla comes from the pod of which kind of flower?', truth: 'Orchid', kidSafe: true },
  { question: 'Chocolate is made from the seeds of which tree?', truth: 'Cacao', kidSafe: true },
  { question: 'Which nut grows attached to the bottom of a fleshy “apple”?', truth: 'Cashew', kidSafe: true },
  { question: 'Which plant is the tallest grass, growing very fast?', truth: 'Bamboo', kidSafe: true },
  { question: 'What is the national animal of Scotland?', truth: 'Unicorn', kidSafe: true },
  { question: 'Which country’s flag is not a rectangle or square?', truth: 'Nepal', kidSafe: true },
  { question: 'Which US state has only one syllable in its name?', truth: 'Maine', kidSafe: true },
  { question: 'What is the only continent without a native ant species?', truth: 'Antarctica', kidSafe: true },
  { question: 'Which is the largest hot desert in the world?', truth: 'Sahara', kidSafe: true },
  { question: 'In which country would you find Mount Kilimanjaro?', truth: 'Tanzania', kidSafe: true },
  { question: 'Which city was once called Byzantium?', truth: 'Istanbul', kidSafe: false },
  { question: 'What was New York called before it was New York?', truth: 'New Amsterdam', kidSafe: false },
  { question: 'Which metal is liquid at normal room temperature?', truth: 'Mercury', kidSafe: true },
  { question: 'Which planet has the shortest day?', truth: 'Jupiter', kidSafe: true },
  { question: 'Which planet is tipped so far that it spins on its side?', truth: 'Uranus', kidSafe: true },
  { question: 'What is the largest volcano known in our solar system?', truth: 'Olympus Mons', kidSafe: true },
  { question: 'What is Saturn’s largest moon?', truth: 'Titan', kidSafe: true },
  { question: 'What was the first animal to orbit the Earth?', truth: 'A dog named Laika', kidSafe: false },
  { question: 'What toy was first made as a wallpaper cleaner?', truth: 'Play-Doh', kidSafe: true },
  { question: 'Which popular packing material was first meant to be wallpaper?', truth: 'Bubble wrap', kidSafe: true },
  { question: 'What kitchen appliance was inspired by a melted chocolate bar?', truth: 'Microwave oven', kidSafe: true },
  { question: 'What fastener was inspired by burrs stuck to a dog’s fur?', truth: 'Velcro', kidSafe: true },
  { question: 'Which game was originally called “The Landlord’s Game”?', truth: 'Monopoly', kidSafe: true },
  { question: 'What was Google’s search engine first called?', truth: 'BackRub', kidSafe: false },
  { question: 'What is it called when bright light makes you sneeze?', truth: 'Photic sneeze reflex', kidSafe: false },
  { question: 'Which chess word comes from the Persian for “the king is helpless”?', truth: 'Checkmate', kidSafe: false },
  { question: 'What are the dots on dice and dominoes called?', truth: 'Pips', kidSafe: true },
  { question: 'What is the hollow at the bottom of a wine bottle called?', truth: 'Punt', kidSafe: false },
  { question: 'What is the fear of being without your mobile phone called?', truth: 'Nomophobia', kidSafe: true },
  { question: 'What is the study of flags called?', truth: 'Vexillology', kidSafe: true },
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
