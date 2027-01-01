import type { GamePlayer, GenericPublicState } from './adapter'

/** The players either side of the current one, skipping anyone who has finished. */
export function turnNeighbors(
  players: GamePlayer[],
  currentIndex: number,
  direction: 1 | -1 = 1,
  skipIds: string[] = [],
): { prev: GamePlayer | null; current: GamePlayer | null; next: GamePlayer | null } {
  const n = players.length
  const current = players[currentIndex] ?? null
  if (!current || n === 1) return { prev: null, current, next: null }
  const find = (way: 1 | -1) => {
    for (let step = 1; step < n; step++) {
      const candidate = players[(currentIndex + way * step + n * step) % n]!
      if (!skipIds.includes(candidate.id)) return candidate
    }
    return null
  }
  return { prev: find(direction === 1 ? -1 : 1), current, next: find(direction) }
}

const HOLDER_GAMES = ['bomb-pass', 'hot-potato-meteor']
const GUESSING_GAMES = ['doodle-dash', 'shape-and-guess']

/** Moments when the game keeps a current player on file but is not waiting for them alone. */
function everyoneWaits({ gameKey, data, phase }: GenericPublicState): boolean {
  if (phase !== 'playing') return true
  switch (gameKey) {
    case 'noughts-and-crosses': return data.roundPauseUntil != null
    case 'bluff-cheat': return data.bluffOpen === true
    case 'battleships': return data.stage === 'placing'
    case 'make-21': return data.stage !== 'acting'
    case 'mini-golf-showdown': return data.stage !== 'aim'
    default: return GUESSING_GAMES.includes(gameKey) && data.stage === 'reveal'
  }
}

/** Whose turn it is and who follows, or nulls when the game waits for everyone or for nobody. */
export function turnOrder(game: GenericPublicState): { current: GamePlayer | null; next: GamePlayer | null } {
  const { data, players, gameKey } = game
  if (everyoneWaits(game)) return { current: null, next: null }
  if (HOLDER_GAMES.includes(gameKey)) {
    const alive = !Array.isArray(data.aliveIds) || data.aliveIds.includes(data.holderId)
    // The holder picks who is next, so there is no order to show.
    return { current: alive ? players.find((player) => player.id === data.holderId) ?? null : null, next: null }
  }
  if (gameKey === 'bomb-defuse') {
    return { current: players.find((player) => player.id === data.defuserId) ?? null, next: null }
  }
  const index = typeof data.current === 'number' ? data.current
    : typeof data.activePlayerIndex === 'number' ? data.activePlayerIndex : -1
  const skip = [data.finishedOrder, data.holedIds, data.eliminated]
    .flatMap((ids) => (Array.isArray(ids) ? ids as string[] : []))
  const { current, next } = turnNeighbors(players, index, data.direction === -1 ? -1 : 1, skip)
  return current && skip.includes(current.id) ? { current: null, next: null } : { current, next }
}

export function isLocalPlayersTurn(game: GenericPublicState, playerId: string): boolean {
  return turnOrder(game).current?.id === playerId
}

/** Milliseconds to count down on screen, or null when nothing is running that players should see. */
export function timeLeft(game: GenericPublicState): number | null {
  if (game.phase !== 'playing') return null
  // Snap's deadline would give away when the next card falls.
  if (game.gameKey === 'snap') return null
  if (game.data.stage === 'rolling' || game.data.stage === 'playback') return null
  const own = game.data.remainingMs
  if (typeof own === 'number' && own > 0) return own
  return game.remainingMs ?? null
}

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13
  return `${n}${teen ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

export function placeOf(game: GenericPublicState, playerId: string): number | null {
  return game.places?.[game.players.findIndex((player) => player.id === playerId)] || null
}

/** How the whole match ended, in words everyone can follow. */
export function matchHeadline(game: GenericPublicState): string {
  if (typeof game.data.teamWon === 'boolean') return game.data.teamWon ? 'Your team won!' : 'The team lost this time'
  const winner = game.players.find((player) => player.id === game.winnerId)
  if (winner) return `${winner.name} wins!`
  return game.players.length < 2 ? 'Well played!' : 'It’s a draw!'
}

export type PlayerResult = { tone: 'good' | 'bad' | 'even'; title: string }

/** One player's own result, for their phone. */
export function myMatchResult(game: GenericPublicState, playerId: string): PlayerResult {
  if (typeof game.data.teamWon === 'boolean') return { tone: game.data.teamWon ? 'good' : 'bad', title: matchHeadline(game) }
  if (!game.players.some((player) => player.id === playerId)) return { tone: 'even', title: matchHeadline(game) }
  if (game.winnerId === playerId) return { tone: 'good', title: 'You won!' }
  if (game.winnerId === null && game.players.length < 2) return { tone: 'good', title: 'Well played!' }
  const place = placeOf(game, playerId)
  if (game.winnerId === null && (place === 1 || place === null)) return { tone: 'even', title: 'It’s a draw!' }
  return { tone: 'even', title: place ? `You came ${ordinal(place)}` : 'Good game!' }
}

const ONE_ANSWER_GAMES = ['quiz-show', 'colour-clash']

/** One player's result for the round just finished, or null while a round is being played. */
export function myRoundResult(game: GenericPublicState, playerId: string): PlayerResult | null {
  const index = game.players.findIndex((player) => player.id === playerId)
  const gained = game.roundPoints?.[index]
  if (gained === undefined) return null
  if (game.gameKey === 'make-21') {
    if (gained === 0) return { tone: 'even', title: 'No chips won or lost' }
    return gained > 0
      ? { tone: 'good', title: `You won ${gained} chips!` }
      : { tone: 'bad', title: `You lost ${-gained} chips` }
  }
  const oneAnswer = ONE_ANSWER_GAMES.includes(game.gameKey)
  if (gained > 0) return { tone: 'good', title: oneAnswer ? `Correct! +${gained}` : `+${gained} points!` }
  return { tone: 'bad', title: oneAnswer ? 'Not this time' : 'No points this round' }
}
