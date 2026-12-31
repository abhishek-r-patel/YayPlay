import { createDeck, shuffle } from './deck'
import { COLORS, GAME_NAME, TARGET_SCORE } from './types'
import type {
  Card, ChallengeReveal, Color, GameAction, GameState, MatchFormat, Player, PublicGame,
} from './types'

const CHALLENGE_MS = 60_000
const DISCONNECT_MS = 60_000

export function isPlayable(card: Card, top: Card, color: Color): boolean {
  return card.color === null || card.color === color ||
    (card.kind === 'number' && top.kind === 'number' && card.value === top.value) ||
    (card.kind !== 'number' && card.color !== null && card.kind === top.kind)
}

function drawTo(state: GameState, playerId: string, count: number): Card[] {
  const hand = state.hands[playerId]
  if (!hand) throw new Error('Unknown player.')
  const drawn: Card[] = []
  for (let index = 0; index < count; index++) {
    if (state.drawPile.length === 0 && state.discard.length > 1) {
      const top = state.discard.pop()!
      state.drawPile = shuffle(state.discard)
      state.discard = [top]
    }
    const card = state.drawPile.pop()
    if (!card) break
    hand.push(card)
    drawn.push(card)
  }
  return drawn
}

function nextIndex(state: Pick<GameState, 'players' | 'direction' | 'current'>, from = state.current, steps = 1): number {
  return (from + state.direction * steps + state.players.length * 2) % state.players.length
}

function nextEligibleIndex(state: Pick<GameState, 'players' | 'direction' | 'current' | 'eligiblePlayerIds'>, from = state.current): number {
  let index = nextIndex(state, from)
  for (let tries = 0; tries < state.players.length; tries++) {
    if (state.eligiblePlayerIds.includes(state.players[index]!.id)) return index
    index = nextIndex(state, index)
  }
  throw new Error('There are no eligible players.')
}

function advance(state: GameState, steps = 1): void {
  const blocked = state.eligiblePlayerIds.length < state.players.length
  for (let step = 0; step < steps; step++) {
    state.current = nextIndex(state)
    if (blocked) {
      for (let tries = 0; tries < state.players.length; tries++) {
        if (state.eligiblePlayerIds.includes(state.players[state.current]!.id)) break
        state.current = nextIndex(state)
      }
    }
  }
}

function clearTurnClock(state: GameState): void {
  state.turnDeadline = null
  state.turnRemainingMs = null
  state.disconnectDeadline = null
  state.disconnectRemainingMs = null
}

function beginTurn(state: GameState, now: number): void {
  clearTurnClock(state)
  state.phase = 'turn'
  state.turnRemainingMs = state.turnDurationMs
  const player = state.players[state.current]!
  if (player.connected) {
    state.turnDeadline = state.turnDurationMs === null ? null : now + state.turnDurationMs
  } else {
    state.disconnectRemainingMs = DISCONNECT_MS
    state.disconnectDeadline = state.players.some((entry) => entry.connected) ? now + DISCONNECT_MS : null
  }
}

function eligibleIndices(state: GameState): number[] {
  return state.players.flatMap((player, index) =>
    state.eligiblePlayerIds.includes(player.id) ? [index] : [])
}

function setNoWinner(state: GameState): void {
  state.phase = 'finished'
  state.winnerId = null
  state.roundWinnerId = null
  state.walkover = false
  clearTurnClock(state)
}

function finishRound(state: GameState, winnerId: string, now: number): void {
  if (state.challenge) throw new Error('Resolve the Wild Draw Four challenge first.')
  if (state.matchFormat === 'full-podium') {
    if (!state.finishedOrder.includes(winnerId)) {
      state.finishedOrder = [...state.finishedOrder, winnerId]
    }
    state.eligiblePlayerIds = state.eligiblePlayerIds.filter((id) => id !== winnerId)
    if (state.eligiblePlayerIds.length > 1) {
      // Continuous round: skip the finished player and let the next active player continue.
      if (!state.eligiblePlayerIds.includes(state.players[state.current]!.id)) {
        advance(state)
      }
      beginTurn(state, now)
      return
    }
    for (const remainingId of state.eligiblePlayerIds) {
      if (!state.finishedOrder.includes(remainingId)) {
        state.finishedOrder = [...state.finishedOrder, remainingId]
      }
    }
    const total = state.finishedOrder.length
    state.finishedOrder.forEach((playerId, index) => {
      state.scores[playerId] = Math.max(0, total - 1 - index)
    })
    state.roundWinnerId = state.finishedOrder[0] ?? winnerId
    state.roundPoints = state.scores[state.roundWinnerId] ?? 0
    state.winnerId = state.finishedOrder[0] ?? winnerId
    state.phase = 'finished'
    clearTurnClock(state)
    return
  }
  const roundPoints = state.players.reduce((total, player) => {
    if (player.id === winnerId || player.dq || !state.eligiblePlayerIds.includes(player.id)) return total
    return total + state.hands[player.id]!.reduce((sum, card) => sum + cardPoints(card), 0)
  }, 0)
  state.roundWinnerId = winnerId
  state.roundPoints = roundPoints
  state.scores[winnerId] = (state.scores[winnerId] ?? 0) + roundPoints
  clearTurnClock(state)
  if (state.matchFormat === 'quick-game' || (state.scores[winnerId] ?? 0) >= TARGET_SCORE) {
    state.phase = 'finished'
    state.winnerId = winnerId
  } else {
    state.phase = 'round-ended'
    state.winnerId = null
  }
}

function closeLastCardOnMove(state: GameState): void {
  if (state.lastCard) state.lastCard = null
}

function movePastTarget(state: GameState, targetId: string): void {
  state.current = state.players.findIndex((player) => player.id === targetId)
  advance(state)
}

function resolveCard(state: GameState, card: Card, actorId: string, now: number): void {
  if (card.kind === 'reverse') state.direction = state.direction === 1 ? -1 : 1
  if (card.kind === 'draw2') {
    advance(state)
    drawTo(state, state.players[state.current]!.id, 2)
    advance(state)
  } else if (card.kind === 'skip' || (card.kind === 'reverse' && eligibleIndices(state).length === 2)) {
    advance(state, 2)
  } else {
    advance(state)
  }
  if (state.hands[actorId]!.length === 0) finishRound(state, actorId, now)
  else beginTurn(state, now)
}

function setLastCardOpportunity(state: GameState, actorId: string): void {
  state.lastCard = state.hands[actorId]!.length === 1
    ? { playerId: actorId, sinceVersion: state.version + 1 }
    : null
}

function validateWildChoice(card: Card, color: Color | undefined): Color {
  if (card.color !== null) return card.color
  if (!color || !COLORS.includes(color)) throw new Error('Choose a color first.')
  return color
}

function buildRound(state: GameState, players: Player[], now: number, preserveScores = false): GameState {
  let deck = shuffle(createDeck())
  const hands: Record<string, Card[]> = {}
  for (const player of players) {
    hands[player.id] = player.dq ? [] : deck.splice(0, 7)
  }
  let opening = deck.shift()
  while (opening?.kind === 'wild4') {
    deck.push(opening)
    deck = shuffle(deck)
    opening = deck.shift()
  }
  if (!opening) throw new Error('Could not reveal an opening card.')
  const next: GameState = {
    ...state,
    version: state.version + (preserveScores ? 1 : 0),
    round: preserveScores ? state.round + 1 : 1,
    players: structuredClone(players),
    eligiblePlayerIds: players.filter((player) => !player.dq).map((player) => player.id),
    scores: preserveScores ? { ...state.scores } : Object.fromEntries(players.map((player) => [player.id, 0])),
    dqPlayerIds: preserveScores ? [...state.dqPlayerIds] : [],
    hands, drawPile: deck, discard: [opening], activeColor: opening.color ?? 'red',
    direction: 1, current: 0, phase: 'opening',
    pendingEffect: null, drawnChoice: null, challenge: null, challengeReveal: null, lastCard: null,
    roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
  }
  if (preserveScores) {
    for (const player of next.players) {
      player.connected = state.players.find((entry) => entry.id === player.id)?.connected ?? player.connected
      player.dq = next.dqPlayerIds.includes(player.id)
    }
  }
  const dealer = next.dealer
  next.current = dealer
  advance(next)
  next.activeColor = opening.color ?? 'red'
  if (opening.kind === 'reverse') {
    next.direction = -1
    next.current = dealer
  } else if (opening.kind === 'skip') {
    advance(next)
  } else if (opening.kind === 'draw2') {
    drawTo(next, next.players[next.current]!.id, 2)
    advance(next)
  }
  if (opening.kind === 'wild') {
    next.phase = 'opening'
  } else {
    beginTurn(next, now)
  }
  return next
}

export function startGame(
  players: Player[],
  options: {
    now?: number
    turnSeconds?: 30 | 60 | 90 | null
    dealer?: number
    matchFormat?: MatchFormat
  } = {},
): GameState {
  if (players.length < 2 || players.length > 10 || new Set(players.map((player) => player.id)).size !== players.length) {
    throw new Error(`${GAME_NAME} needs 2–10 distinct players.`)
  }
  const draw = new Uint32Array(1)
  crypto.getRandomValues(draw)
  const dealer = options.dealer ?? draw[0]! % players.length
  const seed: GameState = {
    gameId: crypto.randomUUID(), version: 1, round: 0, dealer,
    matchFormat: options.matchFormat ?? 'classic-500',
    finishedOrder: [],
    players: structuredClone(players), eligiblePlayerIds: players.map((player) => player.id),
    scores: Object.fromEntries(players.map((player) => [player.id, 0])), dqPlayerIds: [],
    hands: {}, drawPile: [], discard: [], activeColor: 'red', direction: 1, current: dealer,
    phase: 'opening', pendingEffect: null, drawnChoice: null, challenge: null,
    challengeReveal: null, lastCard: null, roundWinnerId: null, roundPoints: 0,
    winnerId: null, walkover: false,
    turnDurationMs: options.turnSeconds == null ? null : options.turnSeconds * 1000,
    turnRemainingMs: null, turnDeadline: null, disconnectDeadline: null, disconnectRemainingMs: null,
  }
  return buildRound(seed, players, options.now ?? Date.now())
}

export function startNextRound(state: GameState, now: number): GameState {
  if (state.phase !== 'round-ended') throw new Error('Finish the current round first.')
  const eligible = eligibleIndices(state)
  if (eligible.length === 0) {
    const next = structuredClone(state)
    setNoWinner(next)
    next.version++
    return next
  }
  const next = structuredClone(state)
  next.dealer = (next.dealer + 1) % next.players.length
  while (!next.eligiblePlayerIds.includes(next.players[next.dealer]!.id)) {
    next.dealer = (next.dealer + 1) % next.players.length
  }
  const result = buildRound(next, state.players, now, true)
  result.gameId = state.gameId
  return result
}

export function disqualifyPlayer(state: GameState, playerId: string, now: number): GameState {
  if (state.phase !== 'round-ended') throw new Error('Players can be disqualified only between rounds.')
  if (!state.players.some((player) => player.id === playerId) || state.dqPlayerIds.includes(playerId)) {
    throw new Error('That player cannot be disqualified.')
  }
  const next = structuredClone(state)
  next.dqPlayerIds = [...next.dqPlayerIds, playerId]
  next.eligiblePlayerIds = next.eligiblePlayerIds.filter((id) => id !== playerId)
  next.players.find((player) => player.id === playerId)!.dq = true
  next.version++
  if (next.eligiblePlayerIds.length === 1) {
    next.phase = 'finished'
    next.winnerId = next.eligiblePlayerIds[0]!
    next.walkover = true
  } else if (next.eligiblePlayerIds.length === 0) {
    setNoWinner(next)
  }
  return next
}

function completePlay(state: GameState, actorId: string, card: Card, chosenColor: Color, now: number): void {
  const hand = state.hands[actorId]!
  const top = state.discard.at(-1)!
  if (card.kind === 'wild4') {
    const hasMatch = hand.some((entry) => entry.id !== card.id && entry.color === state.activeColor)
    state.activeColor = chosenColor
    state.discard.push(card)
    hand.splice(hand.findIndex((entry) => entry.id === card.id), 1)
    state.pendingEffect = card
    state.challenge = {
      actorId,
      targetId: state.players[nextEligibleIndex(state)]!.id,
      chosenColor,
      deadline: now + CHALLENGE_MS,
      actorHandAtPlay: structuredClone(hand),
      legal: !hasMatch,
    }
    state.phase = 'challenge'
    clearTurnClock(state)
    setLastCardOpportunity(state, actorId)
    return
  }
  hand.splice(hand.findIndex((entry) => entry.id === card.id), 1)
  state.discard.push(card)
  state.activeColor = chosenColor
  setLastCardOpportunity(state, actorId)
  resolveCard(state, card, actorId, now)
}

function resolveChallenge(
  state: GameState,
  challenged: boolean,
  now: number,
): void {
  const pending = state.challenge
  if (!pending) throw new Error('There is no Wild Draw Four to resolve.')
  const challengeWon = challenged && !pending.legal
  if (challenged) {
    const reveal: ChallengeReveal = {
      challengedPlayerId: pending.actorId,
      cards: structuredClone(pending.actorHandAtPlay),
      legal: pending.legal,
      outcome: challengeWon ? 'guilty' : 'not-guilty',
    }
    state.challengeReveal = { [pending.targetId]: reveal }
  } else {
    state.challengeReveal = null
  }
  if (challengeWon) {
    drawTo(state, pending.actorId, 4)
    state.current = state.players.findIndex((player) => player.id === pending.targetId)
  } else {
    drawTo(state, pending.targetId, challenged ? 6 : 4)
    movePastTarget(state, pending.targetId)
  }
  state.challenge = null
  state.pendingEffect = null
  if (state.hands[pending.actorId]!.length === 0 && !challengeWon) {
    finishRound(state, pending.actorId, now)
  } else {
    beginTurn(state, now)
  }
}

export function applyAction(state: GameState, actorId: string, action: GameAction, now: number): GameState {
  if (action.type === 'leave-match') return disqualifyPlayer(state, actorId, now)
  if (action.type === 'dismiss-challenge') {
    if (!state.challengeReveal?.[actorId]) throw new Error('There is no private challenge reveal to dismiss.')
    const next = structuredClone(state)
    delete next.challengeReveal?.[actorId]
    if (Object.keys(next.challengeReveal ?? {}).length === 0) next.challengeReveal = null
    next.version++
    return next
  }
  if (state.phase === 'finished') throw new Error('The game has finished.')
  if (state.phase === 'round-ended') throw new Error('Start the next round before acting.')
  const player = state.players.find((entry) => entry.id === actorId)
  if (!player || player.dq) throw new Error('You are not an eligible player.')
  if (!player.connected) throw new Error('You are disconnected.')

  if (action.type === 'call' || action.type === 'catch') {
    if (!state.lastCard) throw new Error('There is no last-card opportunity.')
    const next = structuredClone(state)
    if (action.type === 'call') {
      if (state.lastCard.playerId !== actorId) throw new Error('Only that player can call last card.')
      next.lastCard = null
    } else {
      if (state.lastCard.playerId === actorId) throw new Error('Catch your own missed call from another player.')
      drawTo(next, state.lastCard.playerId, 2)
      next.lastCard = null
    }
    next.version++
    return next
  }

  if (state.phase === 'opening') {
    if (state.discard.at(-1)?.kind !== 'wild' || action.type !== 'choose-color') {
      throw new Error('The opening card is not waiting for a color.')
    }
    if (state.players[state.current]?.id !== actorId) throw new Error('It is not your turn.')
    const next = structuredClone(state)
    if (!action.color || !COLORS.includes(action.color)) throw new Error('Choose the opening color first.')
    next.activeColor = action.color
    beginTurn(next, now)
    next.version++
    return next
  }

  if (state.phase === 'challenge') {
    const pending = state.challenge!
    if (actorId !== pending.targetId) throw new Error('Only the affected player can answer the challenge.')
    if (now >= pending.deadline) throw new Error('The Wild Draw Four decision expired.')
    if (action.type !== 'accept-draw-four' && action.type !== 'challenge-draw-four') {
      throw new Error('Accept or challenge the Wild Draw Four.')
    }
    const next = structuredClone(state)
    resolveChallenge(next, action.type === 'challenge-draw-four', now)
    next.version++
    return next
  }

  if (state.phase === 'draw-choice') {
    const pending = state.drawnChoice
    if (!pending || pending.playerId !== actorId) throw new Error('It is not your turn to choose.')
    if (action.type !== 'play-drawn' && action.type !== 'keep-drawn') {
      throw new Error('Play the drawn card or keep it.')
    }
    const next = structuredClone(state)
    next.drawnChoice = null
    if (action.type === 'keep-drawn') {
      advance(next)
      beginTurn(next, now)
      next.version++
      return next
    }
    const drawn = pending.card
    const color = validateWildChoice(drawn, action.color)
    if (!isPlayable(drawn, next.discard.at(-1)!, next.activeColor)) throw new Error('The drawn card cannot be played.')
    closeLastCardOnMove(next)
    completePlay(next, actorId, drawn, color, now)
    next.version++
    return next
  }

  if (state.players[state.current]?.id !== actorId) throw new Error('It is not your turn.')
  if (state.turnDeadline !== null && now >= state.turnDeadline) throw new Error('Your turn time has expired.')
  const next = structuredClone(state)
  if (action.type === 'draw') {
    const drawn = drawTo(next, actorId, 1)[0]
    closeLastCardOnMove(next)
    if (drawn && isPlayable(drawn, next.discard.at(-1)!, next.activeColor)) {
      next.drawnChoice = { playerId: actorId, card: drawn }
      next.phase = 'draw-choice'
      clearTurnClock(next)
    } else {
      advance(next)
      beginTurn(next, now)
    }
  } else if (action.type === 'play') {
    const hand = next.hands[actorId]!
    const card = hand.find((entry) => entry.id === action.cardId)
    if (!card) throw new Error('That card is not in your hand.')
    if (!isPlayable(card, next.discard.at(-1)!, next.activeColor)) throw new Error('That card cannot be played.')
    const color = validateWildChoice(card, action.color)
    closeLastCardOnMove(next)
    completePlay(next, actorId, card, color, now)
  } else {
    throw new Error('That action is not available.')
  }
  next.version++
  return next
}

export function expireChallenge(state: GameState, now: number): GameState {
  if (state.phase !== 'challenge' || !state.challenge || now < state.challenge.deadline) return state
  const next = structuredClone(state)
  resolveChallenge(next, false, now)
  next.version++
  return next
}

export function tick(state: GameState, now: number): GameState {
  const challenge = expireChallenge(state, now)
  if (challenge !== state) return challenge
  if (state.phase === 'draw-choice') {
    if (state.disconnectDeadline === null || now < state.disconnectDeadline) return state
    const kept = structuredClone(state)
    kept.drawnChoice = null
    advance(kept)
    beginTurn(kept, now)
    kept.version++
    return kept
  }
  if (state.phase !== 'turn') return state
  if ((state.turnDeadline === null || now < state.turnDeadline) &&
      (state.disconnectDeadline === null || now < state.disconnectDeadline)) return state
  const next = structuredClone(state)
  closeLastCardOnMove(next)
  advance(next)
  beginTurn(next, now)
  next.version++
  return next
}

export function setPlayerConnection(state: GameState, playerId: string, connected: boolean, now: number): GameState {
  const current = tick(state, now)
  const index = current.players.findIndex((player) => player.id === playerId)
  if (index < 0) throw new Error('Unknown player.')
  if (current.players[index]!.connected === connected) return current
  const next = structuredClone(current)
  next.players[index]!.connected = connected
  if (next.phase === 'draw-choice') {
    const chooserAway = !next.players[next.current]!.connected && next.players.some((player) => player.connected)
    next.disconnectDeadline = chooserAway ? next.disconnectDeadline ?? now + DISCONNECT_MS : null
  }
  if (next.phase === 'turn') {
    if (index === next.current) {
      if (connected) {
        next.disconnectDeadline = null
        next.disconnectRemainingMs = null
        next.turnDeadline = next.turnRemainingMs === null ? null : now + next.turnRemainingMs
      } else {
        if (next.turnDeadline !== null) next.turnRemainingMs = Math.max(0, next.turnDeadline - now)
        next.turnDeadline = null
        next.disconnectRemainingMs = DISCONNECT_MS
        next.disconnectDeadline = next.players.some((player) => player.connected) ? now + DISCONNECT_MS : null
      }
    } else if (!next.players[next.current]!.connected) {
      if (!next.players.some((player) => player.connected) && next.disconnectDeadline !== null) {
        next.disconnectRemainingMs = Math.max(0, next.disconnectDeadline - now)
        next.disconnectDeadline = null
      } else if (connected && next.disconnectDeadline === null && next.disconnectRemainingMs !== null) {
        next.disconnectDeadline = now + next.disconnectRemainingMs
      }
    }
  }
  next.version++
  return next
}

export function publicGame(state: GameState): PublicGame {
  const {
    hands, drawPile, discard, pendingEffect, drawnChoice, lastCard, challenge,
    challengeReveal, turnRemainingMs, disconnectRemainingMs, ...rest
  } = state
  const topCard = discard.at(-1)!
  return {
    ...rest,
    players: state.players.map(({ id, name, color, avatarId, connected }) =>
      ({ id, name, color, avatarId, connected })),
    counts: Object.fromEntries(state.players.map((player) => [player.id, hands[player.id]!.length])),
    topCard,
    drawCount: drawPile.length,
    challengePlayerId: challenge?.targetId ?? null,
    challengeDeadline: challenge?.deadline ?? null,
    drawnCardPlayable: drawnChoice !== null,
    lastCardPlayerId: state.lastCard?.playerId ?? null,
  }
}

export function playableCardIds(state: GameState, playerId: string): string[] {
  if (state.phase === 'draw-choice' && state.drawnChoice?.playerId === playerId) {
    return isPlayable(state.drawnChoice.card, state.discard.at(-1)!, state.activeColor)
      ? [state.drawnChoice.card.id]
      : []
  }
  if (state.phase !== 'turn' || state.players[state.current]?.id !== playerId ||
      !state.players[state.current]?.connected) return []
  return (state.hands[playerId] ?? [])
    .filter((card) => isPlayable(card, state.discard.at(-1)!, state.activeColor))
    .map((card) => card.id)
}

export function challengeRevealFor(state: GameState, playerId: string): ChallengeReveal | null {
  return state.challengeReveal?.[playerId] ?? null
}

export function cardPoints(card: Card): number {
  if (card.kind === 'number') return card.value ?? 0
  return card.color === null ? 50 : 20
}

export function standings(state: GameState): Array<{ playerId: string; points: number; position: number }> {
  const sorted = state.players
    .filter((player) => !player.dq)
    .map((player) => ({ playerId: player.id, points: state.scores[player.id] ?? 0 }))
    .sort((left, right) => right.points - left.points)
  let position = 1
  return sorted.map((entry, index) => {
    if (index > 0 && entry.points !== sorted[index - 1]!.points) position = index + 1
    return { ...entry, position }
  })
}

export function finalPlacements(state: GameState): Array<{
  playerId: string
  placement: number | null
  disqualified: boolean
  points: number
}> {
  if (state.phase !== 'finished' || state.winnerId === null) {
    throw new Error('The match has not finished with a winner.')
  }
  // A quick-game winner can tie on zero points, so the winner is ranked first explicitly.
  const rankPoints = (id: string) => id === state.winnerId ? Number.POSITIVE_INFINITY : state.scores[id] ?? 0
  const eligible = state.players
    .filter((player) => !state.dqPlayerIds.includes(player.id))
    .sort((left, right) => rankPoints(right.id) - rankPoints(left.id))
  const placementByPlayer = new Map<string, number>()
  let previousPoints: number | null = null
  let rank = 0
  eligible.forEach((player, index) => {
    const points = rankPoints(player.id)
    if (previousPoints !== points) rank = index + 1
    previousPoints = points
    placementByPlayer.set(player.id, rank)
  })
  return state.players.map((player) => {
    const disqualified = state.dqPlayerIds.includes(player.id)
    return {
      playerId: player.id,
      placement: disqualified ? null : placementByPlayer.get(player.id) ?? null,
      disqualified,
      points: state.scores[player.id] ?? 0,
    }
  })
}
