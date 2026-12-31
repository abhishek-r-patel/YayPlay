import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'
import { applyOps, packStrokes, type Stroke } from './drawing'
import { KID_WORDS, OTHER_WORDS } from './words'

export const CHOOSE_MS = 10_000
export const REVEAL_MS = 6_000
export const ARTIST_AWAY_MS = 15_000
export const MAX_GUESS_LENGTH = 40
const SHOWN_GUESSES = 6

export type DoodleStage = 'choose' | 'draw' | 'reveal' | 'done'

export type DoodleState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  turnsEach: number
  turnMs: number
  kidsMode: boolean
  /** Counts from 0; the artist is turn % players. Sent with every action so late ones are refused. */
  turn: number
  stage: DoodleStage
  choices: string[]
  word: string
  used: string[]
  strokes: Stroke[]
  /** Index of the letter shown at half time. */
  hint: number | null
  scores: number[]
  /** Points won by guessing this turn, or null. Indexed like players. */
  guessed: (number | null)[]
  close: boolean[]
  wrong: { name: string; text: string }[]
  artistPoints: number
  artistAwayAt: number | null
  deadline: number | null
  notice: string
}

const artistIndex = (state: DoodleState): number => state.turn % state.players.length

export const normaliseGuess = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/** True when one added, removed or changed letter turns one into the other. */
export function oneLetterOff(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  let end = 0
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  return Math.max(a.length, b.length) - start - end === 1
}

export function maskWord(word: string, hint: number | null): string {
  return [...word].map((char, i) => (/[a-z]/i.test(char) && i !== hint ? '_' : char)).join('')
}

function pickChoices(state: DoodleState): string[] {
  const all = state.kidsMode ? KID_WORDS : [...KID_WORDS, ...OTHER_WORDS]
  const fresh = all.filter((word) => !state.used.includes(word))
  return Array.from({ length: 3 }, () => fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0]!)
}

/** Starts the given turn, passing over artists who are not connected. */
function startTurn(state: DoodleState, turn: number, now: number): DoodleState {
  const total = state.turnsEach * state.players.length
  let next = turn
  while (next < total && !state.players[next % state.players.length]!.connected) next++
  const cleared = {
    ...state,
    strokes: [],
    hint: null,
    guessed: state.players.map(() => null),
    close: state.players.map(() => false),
    wrong: [],
    word: '',
    artistPoints: 0,
    artistAwayAt: null,
  }
  if (next >= total) {
    return { ...cleared, phase: 'finished', stage: 'done', choices: [], deadline: null, notice: 'Game over!' }
  }
  const artist = state.players[next % state.players.length]!
  return {
    ...cleared,
    turn: next,
    stage: 'choose',
    choices: pickChoices(state),
    deadline: now + CHOOSE_MS,
    notice: `${artist.name} is choosing a word.`,
  }
}

function startDrawing(state: DoodleState, word: string, now: number): DoodleState {
  return {
    ...state,
    stage: 'draw',
    word,
    used: [...state.used, word],
    choices: [],
    deadline: now + state.turnMs,
    notice: `${state.players[artistIndex(state)]!.name} is drawing.`,
  }
}

/** The artist gets the average over everyone who could guess, or nothing if they left. */
function reveal(state: DoodleState, now: number, artistLeft = false): DoodleState {
  const artist = artistIndex(state)
  const eligible = state.players.filter((p, i) => i !== artist && (p.connected || state.guessed[i] !== null)).length
  const total = state.guessed.reduce<number>((sum, points) => sum + (points ?? 0), 0)
  const artistPoints = artistLeft || eligible === 0 ? 0 : Math.round(total / eligible)
  return {
    ...state,
    stage: 'reveal',
    scores: state.scores.map((score, i) => score + (i === artist ? artistPoints : 0)),
    artistPoints,
    artistAwayAt: null,
    deadline: now + REVEAL_MS,
    notice: `The word was “${state.word}”.`,
  }
}

function everyoneGuessed(state: DoodleState): boolean {
  const artist = artistIndex(state)
  return state.guessed.some((points) => points !== null) &&
    state.players.every((p, i) => i === artist || !p.connected || state.guessed[i] !== null)
}

function addGuess(state: DoodleState, actor: number, text: string, now: number): DoodleState {
  const guess = normaliseGuess(text)
  const word = normaliseGuess(state.word)
  const name = state.players[actor]!.name
  const close = state.close.map((value, i) => (i === actor ? oneLetterOff(guess, word) : value))

  if (guess === word) {
    const points = Math.max(20, Math.round((100 * Math.max(0, state.deadline! - now)) / state.turnMs))
    const next = {
      ...state,
      close,
      guessed: state.guessed.map((value, i) => (i === actor ? points : value)),
      scores: state.scores.map((score, i) => score + (i === actor ? points : 0)),
      notice: `${name} got it!`,
    }
    return everyoneGuessed(next) ? reveal(next, now) : next
  }
  // Near misses and anything containing the word would give the answer away on the TV.
  if (close[actor] || guess.includes(word)) return { ...state, close }
  return { ...state, close, wrong: [...state.wrong, { name, text: text.trim() }].slice(-SHOWN_GUESSES) }
}

function winnerId(state: DoodleState): string | null {
  if (state.phase !== 'finished') return null
  const best = Math.max(...state.scores)
  const leaders = state.players.filter((_, i) => state.scores[i] === best)
  return leaders.length === 1 ? leaders[0]!.id : null
}

export const doodleDashModule: GameModule<DoodleState> = {
  id: 'doodle-dash',
  name: 'Doodle Dash',
  minPlayers: 3,
  maxPlayers: 8,
  hasPrivateState: true,

  createState(gameId, players, settings: GameSettings, now): DoodleState {
    if (players.length < 3 || players.length > 8) throw new Error('Doodle Dash requires 3 to 8 players.')
    const turnsEach = Number(settings.turns)
    const seconds = Number(settings.turnSeconds)
    return startTurn({
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      turnsEach: [1, 2, 3].includes(turnsEach) ? turnsEach : 1,
      turnMs: ([60, 80, 100].includes(seconds) ? seconds : 80) * 1000,
      kidsMode: settings.kidsMode === true,
      turn: 0,
      stage: 'choose',
      choices: [],
      word: '',
      used: [],
      strokes: [],
      hint: null,
      scores: players.map(() => 0),
      guessed: [],
      close: [],
      wrong: [],
      artistPoints: 0,
      artistAwayAt: null,
      deadline: null,
      notice: '',
    }, 0, now)
  },

  dispatch(state, actorId, action, now): DispatchOutcome<DoodleState> {
    const reject = (reason: string): DispatchOutcome<DoodleState> => ({ state, status: 'rejected', reason })
    const accept = (next: DoodleState): DispatchOutcome<DoodleState> =>
      ({ state: { ...next, version: state.version + 1 }, status: 'accepted', reason: null })
    if (state.phase !== 'playing') return reject('Game finished.')
    const actor = state.players.findIndex((p) => p.id === actorId)
    if (actor < 0 || !isRecord(action)) return reject('Invalid action.')
    if (action.turn !== state.turn) return reject('That turn has passed.')
    const isArtist = actor === artistIndex(state)

    if (action.type === 'choose' && isArtist && state.stage === 'choose') {
      const word = state.choices[action.index as number]
      return word ? accept(startDrawing(state, word, now)) : reject('Choose one of the words.')
    }
    if (state.stage !== 'draw') return reject('Not right now.')
    if (action.type === 'draw' && isArtist && Array.isArray(action.ops) && action.ops.length <= 100) {
      return accept({ ...state, strokes: applyOps(state.strokes, action.ops) })
    }
    if (action.type === 'guess' && !isArtist) {
      const { text } = action
      if (state.guessed[actor] !== null) return reject('You already got it.')
      if (typeof text !== 'string' || text.length > MAX_GUESS_LENGTH || !normaliseGuess(text)) return reject('Type a guess.')
      return accept(addGuess(state, actor, text, now))
    }
    return reject('Invalid action.')
  },

  isStreamAction: (payload) => isRecord(payload) && payload.type === 'draw',

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.deadline === null) return { state, changed: false }
    const due = now >= state.deadline
    const artistLeft = state.artistAwayAt !== null && now - state.artistAwayAt >= ARTIST_AWAY_MS
    let next: DoodleState
    if (state.stage === 'choose' && due) {
      next = startDrawing(state, state.choices[Math.floor(Math.random() * state.choices.length)]!, now)
    } else if (state.stage === 'draw' && (due || artistLeft || everyoneGuessed(state))) {
      next = reveal(state, now, artistLeft)
    } else if (state.stage === 'draw' && state.hint === null && now >= state.deadline - state.turnMs / 2) {
      const letters = [...state.word].flatMap((char, i) => (/[a-z]/i.test(char) ? [i] : []))
      next = { ...state, hint: letters[Math.floor(Math.random() * letters.length)]! }
    } else if (state.stage === 'reveal' && due) {
      next = startTurn(state, state.turn + 1, now)
    } else {
      return { state, changed: false }
    }
    return { state: { ...next, version: state.version + 1 }, changed: true }
  },

  setConnection(state, playerId, connected, now) {
    const isArtist = state.players[artistIndex(state)]?.id === playerId
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)),
      artistAwayAt: isArtist ? (connected ? null : state.artistAwayAt ?? now) : state.artistAwayAt,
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
    const shown = state.stage === 'reveal' || state.stage === 'done'
    return {
      gameKey: 'doodle-dash',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: winnerId(state),
      walkover: false,
      turnDeadline: state.deadline,
      data: {
        stage: state.stage,
        turn: state.turn,
        totalTurns: state.turnsEach * state.players.length,
        current: artistIndex(state),
        artistId: state.players[artistIndex(state)]!.id,
        mask: shown ? state.word : maskWord(state.word, state.hint),
        strokes: packStrokes(state.strokes),
        scores: state.scores,
        guessedIds: state.players.filter((_, i) => state.guessed[i] !== null).map((p) => p.id),
        wrong: state.kidsMode ? [] : state.wrong,
        artistPoints: state.artistPoints,
        // Sent as time left, not a deadline, so a phone with a wrong clock still counts correctly.
        remainingMs: state.deadline === null ? 0 : Math.max(0, state.deadline - Date.now()),
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    const index = state.players.findIndex((p) => p.id === playerId)
    if (index < 0) return null
    const isArtist = index === artistIndex(state)
    return {
      gameKey: 'doodle-dash',
      gameId: state.gameId,
      version: state.version,
      data: {
        turn: state.turn,
        choices: isArtist ? state.choices : [],
        word: isArtist ? state.word : '',
        close: state.close[index] ?? false,
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => raw as GenericPrivateState,
}
