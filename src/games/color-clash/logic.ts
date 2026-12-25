import { createDeck, shuffle } from './deck'
import { COLORS } from './types'
import type { Card, Color, GameAction, GameState, Player, PublicGame } from './types'

export function isPlayable(card: Card, top: Card, color: Color): boolean {
  return card.color === null || card.color === color ||
    (card.kind === 'number' && top.kind === 'number' && card.value === top.value) ||
    (card.kind !== 'number' && card.color !== null && card.kind === top.kind)
}

export function startGame(players: Player[], options: { now?: number; turnSeconds?: 30 | 60 | 90 | null } = {}): GameState {
  if (players.length < 2 || players.length > 10 || new Set(players.map((p) => p.id)).size !== players.length) {
    throw new Error('Color Clash needs 2–10 distinct players.')
  }
  let deck = shuffle(createDeck())
  const hands: Record<string, Card[]> = {}
  for (const player of players) hands[player.id] = deck.splice(0, 7)
  if (!deck.some((card) => card.kind === 'number')) throw new Error('Could not find an opening number card.')
  let top = deck.shift()!
  while (top.kind !== 'number') {
    deck.push(top)
    deck = shuffle(deck)
    top = deck.shift()!
  }
  const random = new Uint32Array(1)
  crypto.getRandomValues(random)
  const state: GameState = {
    gameId: crypto.randomUUID(), version: 1, players: structuredClone(players), hands, drawPile: deck,
    discard: [top], activeColor: top.color!, direction: 1,
    current: random[0]! % players.length, phase: 'turn',
    callPlayerId: null, callDeadline: null, pendingEffect: null, winnerId: null,
    turnDurationMs: options.turnSeconds == null ? null : options.turnSeconds * 1000,
    turnRemainingMs: null, turnDeadline: null, disconnectDeadline: null, disconnectRemainingMs: null,
  }
  beginTurn(state, options.now ?? Date.now())
  return state
}

function draw(state: GameState, playerId: string, count: number): void {
  const hand = state.hands[playerId]
  if (!hand) throw new Error('Unknown player.')
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0 && state.discard.length > 1) {
      const top = state.discard.pop()!
      state.drawPile = shuffle(state.discard)
      state.discard = [top]
    }
    const card = state.drawPile.pop()
    if (!card) break
    hand.push(card)
  }
}

function advance(state: GameState, steps = 1): void {
  state.current = (state.current + state.direction * steps + state.players.length * 2) % state.players.length
}

function clearTurnClock(state: GameState): void {
  state.turnDeadline = null
  state.turnRemainingMs = null
  state.disconnectDeadline = null
  state.disconnectRemainingMs = null
}

function beginTurn(state: GameState, now: number): void {
  clearTurnClock(state)
  state.turnRemainingMs = state.turnDurationMs
  if (state.players[state.current]!.connected) {
    state.turnDeadline = state.turnDurationMs === null ? null : now + state.turnDurationMs
  } else {
    state.disconnectRemainingMs = 60000
    state.disconnectDeadline = state.players.some((player) => player.connected) ? now + 60000 : null
  }
}

function resolveEffect(state: GameState, card: Card, actorId: string, now: number): void {
  if (card.kind === 'reverse') state.direction = state.direction === 1 ? -1 : 1
  if (card.kind === 'draw2' || card.kind === 'wild4') {
    advance(state)
    draw(state, state.players[state.current]!.id, card.kind === 'draw2' ? 2 : 4)
    advance(state)
  } else if (card.kind === 'skip' || (card.kind === 'reverse' && state.players.length === 2)) {
    advance(state, 2)
  } else {
    advance(state)
  }
  if (state.hands[actorId]!.length === 0) {
    state.phase = 'finished'
    state.winnerId = actorId
    clearTurnClock(state)
  } else {
    state.phase = 'turn'
    beginTurn(state, now)
  }
}

export function expireCall(state: GameState, now: number): GameState {
  if (state.phase !== 'call' || state.callDeadline === null || now < state.callDeadline) return state
  const next = structuredClone(state)
  const actor = next.callPlayerId!
  draw(next, actor, 2)
  next.callDeadline = null
  next.callPlayerId = null
  resolveEffect(next, next.pendingEffect!, actor, now)
  next.pendingEffect = null
  next.version++
  return next
}

export function applyAction(state: GameState, actorId: string, action: GameAction, now: number): GameState {
  if (state.phase === 'finished') throw new Error('The game has finished.')
  if (state.phase === 'call') {
    if (action.type !== 'call' || state.callPlayerId !== actorId || state.callDeadline === null || now >= state.callDeadline) {
      throw new Error('The last-card call is not available.')
    }
    const next = structuredClone(state)
    next.callDeadline = null
    next.callPlayerId = null
    if (!state.players.find((player) => player.id === actorId)?.connected) throw new Error('You are disconnected.')
    resolveEffect(next, next.pendingEffect!, actorId, now)
    next.pendingEffect = null
    next.version++
    return next
  }
  if (state.players[state.current]?.id !== actorId) throw new Error('It is not your turn.')
  if (!state.players[state.current]!.connected) throw new Error('You are disconnected.')
  if (state.turnDeadline !== null && now >= state.turnDeadline) throw new Error('Your turn time has expired.')
  const next = structuredClone(state)
  if (action.type === 'draw') {
    draw(next, actorId, 1)
    advance(next)
    beginTurn(next, now)
  } else if (action.type === 'play') {
    const hand = next.hands[actorId]
    const index = hand?.findIndex((card) => card.id === action.cardId) ?? -1
    if (!hand || index < 0) throw new Error('That card is not in your hand.')
    const card = hand[index]!
    if (!isPlayable(card, next.discard.at(-1)!, next.activeColor)) throw new Error('That card cannot be played.')
    if (card.color === null && (!action.color || !COLORS.includes(action.color))) throw new Error('Choose a color first.')
    hand.splice(index, 1)
    next.discard.push(card)
    next.activeColor = card.color ?? action.color!
    if (hand.length === 1) {
      next.phase = 'call'
      next.callPlayerId = actorId
      next.callDeadline = now + 5000
      next.pendingEffect = card
      clearTurnClock(next)
    } else {
      resolveEffect(next, card, actorId, now)
    }
  } else {
    throw new Error('There is no last-card call to make.')
  }
  next.version++
  return next
}

export function publicGame(state: GameState): PublicGame {
  const { hands, drawPile, discard, pendingEffect: _pendingEffect, turnRemainingMs: _turnRemainingMs,
    disconnectRemainingMs: _disconnectRemainingMs, ...rest } = state
  return {
    ...rest, counts: Object.fromEntries(state.players.map((p) => [p.id, hands[p.id]!.length])),
    topCard: discard.at(-1)!, drawCount: drawPile.length,
  }
}

export function playableCardIds(state: GameState, playerId: string): string[] {
  if (state.phase !== 'turn' || state.players[state.current]?.id !== playerId || !state.players[state.current]?.connected) return []
  return (state.hands[playerId] ?? []).filter((card) => isPlayable(card, state.discard.at(-1)!, state.activeColor)).map((card) => card.id)
}

export function tick(state: GameState, now: number): GameState {
  if (state.phase === 'call') return expireCall(state, now)
  if (state.phase !== 'turn') return state
  if ((state.turnDeadline === null || now < state.turnDeadline) &&
      (state.disconnectDeadline === null || now < state.disconnectDeadline)) return state
  const next = structuredClone(state)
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
  if (next.phase === 'turn') {
    if (index === next.current) {
      if (connected) {
        next.disconnectDeadline = null
        next.disconnectRemainingMs = null
        next.turnDeadline = next.turnRemainingMs === null ? null : now + next.turnRemainingMs
      } else {
        if (next.turnDeadline !== null) next.turnRemainingMs = Math.max(0, next.turnDeadline - now)
        next.turnDeadline = null
        next.disconnectRemainingMs = 60000
        next.disconnectDeadline = next.players.some((player) => player.connected) ? now + 60000 : null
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

export function standings(state: GameState): Array<{ playerId: string; cardCount: number; position: number }> {
  if (state.phase !== 'finished' || state.winnerId === null) throw new Error('The game has not finished.')
  const sorted = state.players.map((player) => ({
    playerId: player.id,
    cardCount: state.hands[player.id]!.length,
  })).sort((a, b) => a.playerId === state.winnerId ? -1 : b.playerId === state.winnerId ? 1 : a.cardCount - b.cardCount)
  let position = 1
  return sorted.map((entry, index) => {
    if (index > 0 && entry.cardCount !== sorted[index - 1]!.cardCount) position = index + 1
    return { ...entry, position }
  })
}
