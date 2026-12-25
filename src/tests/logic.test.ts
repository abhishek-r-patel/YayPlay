import { describe, expect, it, vi } from 'vitest'
import * as deck from '../games/color-clash/deck'
import { applyAction, expireCall, isPlayable, playableCardIds, publicGame, setPlayerConnection, standings, startGame, tick } from '../games/color-clash/logic'
import type { Card, GameState, Player } from '../games/color-clash/types'

const players: Player[] = [
  { id: 'alice', name: 'Alice', color: '#b71c1c', connected: true },
  { id: 'bob', name: 'Bob', color: '#0d47a1', connected: true },
]
const card = (id: string, color: Card['color'], kind: Card['kind'], value?: number): Card =>
  ({ id, color, kind, ...(value === undefined ? {} : { value }) })

function game(): GameState {
  return {
    gameId: 'game', version: 1, players, current: 0, direction: 1, phase: 'turn',
    hands: {
      alice: [card('a', 'red', 'number', 4), card('b', 'blue', 'number', 3), card('c', null, 'wild')],
      bob: [card('d', 'green', 'number', 9)],
    },
    drawPile: [card('draw1', 'yellow', 'number', 2), card('draw2', 'blue', 'number', 2)],
    discard: [card('top', 'red', 'number', 3)], activeColor: 'red',
    callPlayerId: null, callDeadline: null, pendingEffect: null, winnerId: null,
    turnDurationMs: null, turnRemainingMs: null, turnDeadline: null,
    disconnectDeadline: null, disconnectRemainingMs: null,
  }
}

describe('Color Clash rules', () => {
  it('deals seven cards each and opens with a number card', () => {
    const state = startGame(players)
    expect(state.hands.alice).toHaveLength(7)
    expect(state.hands.bob).toHaveLength(7)
    expect(state.discard[0]?.kind).toBe('number')
    expect(state.drawPile).toHaveLength(93)
  })

  it('deals a complete game to ten players and rejects an eleventh', () => {
    const tenPlayers: Player[] = Array.from({ length: 10 }, (_, index) => ({
      id: `player-${index}`, name: `Player ${index}`, color: '#b71c1c', connected: true,
    }))
    const state = startGame(tenPlayers)
    for (const player of tenPlayers) expect(state.hands[player.id]).toHaveLength(7)
    expect(state.drawPile).toHaveLength(37)
    expect(state.discard[0]?.kind).toBe('number')
    const actor = state.players[state.current]!
    const afterDraw = applyAction(state, actor.id, { type: 'draw' }, 0)
    expect(afterDraw.current).toBe((state.current + 1) % 10)
    expect(() => startGame([...tenPlayers, { ...tenPlayers[0]!, id: 'extra' }])).toThrow('2–10 distinct players')
  })

  it('reshuffles unsuitable opening cards back into the draw pile', () => {
    const cards = [
      ...Array.from({ length: 14 }, (_, index) => card(`deal${index}`, 'blue', 'number', 1)),
      card('skip', 'red', 'skip'),
      card('opening', 'red', 'number', 4),
      card('last', 'green', 'number', 2),
    ]
    const shuffle = vi.spyOn(deck, 'shuffle').mockImplementation((items) => [...items])
    vi.spyOn(deck, 'createDeck').mockReturnValue(cards)
    try {
      const state = startGame(players)
      expect(state.discard[0]?.id).toBe('opening')
      expect(state.drawPile.map((item) => item.id)).toEqual(['last', 'skip'])
      expect(shuffle).toHaveBeenCalledTimes(2)
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('matches color, number or symbol, but not a colored card against a wild', () => {
    const top = card('top', 'red', 'number', 3)
    expect(isPlayable(card('a', 'red', 'number', 8), top, 'red')).toBe(true)
    expect(isPlayable(card('a', 'blue', 'number', 3), top, 'red')).toBe(true)
    expect(isPlayable(card('a', 'blue', 'skip'), card('t', 'red', 'skip'), 'red')).toBe(true)
    expect(isPlayable(card('a', 'blue', 'number', 4), top, 'red')).toBe(false)
    expect(isPlayable(card('a', 'blue', 'number', 4), card('t', null, 'wild'), 'red')).toBe(false)
  })

  it('rejects another player, an unowned card and a wild without a color', () => {
    const state = game()
    expect(() => applyAction(state, 'bob', { type: 'draw' }, 0)).toThrow('not your turn')
    expect(() => applyAction(state, 'alice', { type: 'play', cardId: 'd' }, 0)).toThrow('not in your hand')
    expect(() => applyAction(state, 'alice', { type: 'play', cardId: 'c' }, 0)).toThrow('Choose a color')
    expect(state.hands.alice).toHaveLength(3)
  })

  it('ends a turn immediately on draw and does not change the original state', () => {
    const state = game()
    const next = applyAction(state, 'alice', { type: 'draw' }, 100)
    expect(next.hands.alice).toHaveLength(4)
    expect(next.current).toBe(1)
    expect(state.hands.alice).toHaveLength(3)
  })

  it('delays an effect until a last-card call and rejects late calls', () => {
    const state = game()
    state.hands.alice = [card('skip', 'red', 'skip'), card('a', 'blue', 'number', 3)]
    const pending = applyAction(state, 'alice', { type: 'play', cardId: 'skip' }, 100)
    expect(pending.phase).toBe('call')
    expect(pending.callDeadline).toBe(5100)
    expect(() => applyAction(pending, 'alice', { type: 'call' }, 5100)).toThrow()
    const called = applyAction(pending, 'alice', { type: 'call' }, 5099)
    expect(called.phase).toBe('turn')
    expect(called.current).toBe(0)
    expect(called.hands.alice).toHaveLength(1)
  })

  it('applies the two-card penalty when the call expires', () => {
    const state = game()
    state.hands.alice = [card('a', 'red', 'number', 4), card('b', 'blue', 'number', 3)]
    const pending = applyAction(state, 'alice', { type: 'play', cardId: 'a' }, 100)
    expect(expireCall(pending, 5099)).toBe(pending)
    const expired = expireCall(pending, 5100)
    expect(expired.hands.alice).toHaveLength(3)
    expect(expired.current).toBe(1)
  })

  it('applies a final draw-four before declaring the winner', () => {
    const state = game()
    state.hands.alice = [card('wild4', null, 'wild4')]
    const next = applyAction(state, 'alice', { type: 'play', cardId: 'wild4', color: 'green' }, 0)
    expect(next.phase).toBe('finished')
    expect(next.winnerId).toBe('alice')
    expect(next.activeColor).toBe('green')
    expect(next.hands.bob).toHaveLength(4)
    expect(next.discard).toHaveLength(1)
  })

  it('treats reverse as skip with two players', () => {
    const state = game()
    state.hands.alice = [card('reverse', 'red', 'reverse'), card('a', 'blue', 'number', 3), card('b', null, 'wild')]
    const next = applyAction(state, 'alice', { type: 'play', cardId: 'reverse' }, 0)
    expect(next.direction).toBe(-1)
    expect(next.current).toBe(0)
  })

  it('keeps hidden cards out of the public state and lists only the active hand as playable', () => {
    const state = game()
    const visible = publicGame(state)
    expect(visible).not.toHaveProperty('hands')
    expect(visible).not.toHaveProperty('drawPile')
    expect(visible).not.toHaveProperty('discard')
    expect(playableCardIds(state, 'alice')).toEqual(['a', 'b', 'c'])
    expect(playableCardIds(state, 'bob')).toEqual([])
  })

  it('skips a timed-out turn without drawing and rejects actions at the deadline', () => {
    const state = game()
    state.turnDurationMs = 30000
    state.turnRemainingMs = 30000
    state.turnDeadline = 30000
    expect(() => applyAction(state, 'alice', { type: 'draw' }, 30000)).toThrow('time')
    const next = tick(state, 30000)
    expect(next.current).toBe(1)
    expect(next.hands.alice).toHaveLength(3)
    expect(next.turnDeadline).toBe(60000)
  })

  it('pauses the turn timer during a disconnect and resumes the remaining time', () => {
    const state = game()
    state.turnDurationMs = 30000
    state.turnRemainingMs = 30000
    state.turnDeadline = 30000
    const disconnected = setPlayerConnection(state, 'alice', false, 10000)
    expect(disconnected.turnDeadline).toBeNull()
    expect(disconnected.disconnectDeadline).toBe(70000)
    expect(() => applyAction(disconnected, 'alice', { type: 'draw' }, 11000)).toThrow('disconnected')
    const reconnected = setPlayerConnection(disconnected, 'alice', true, 20000)
    expect(reconnected.turnDeadline).toBe(40000)
    expect(reconnected.disconnectDeadline).toBeNull()
  })

  it('pauses disconnect timeouts when everybody disconnects', () => {
    const first = setPlayerConnection(game(), 'alice', false, 0)
    const allOffline = setPlayerConnection(first, 'bob', false, 10000)
    expect(allOffline.disconnectDeadline).toBeNull()
    expect(tick(allOffline, 100000).current).toBe(0)
    const resumed = setPlayerConnection(allOffline, 'bob', true, 100000)
    expect(resumed.disconnectDeadline).toBe(150000)
    expect(tick(resumed, 150000).current).toBe(1)
  })

  it('keeps the call deadline running when everybody disconnects', () => {
    const state = game()
    state.hands.alice = [card('a', 'red', 'number', 4), card('b', 'blue', 'number', 3)]
    const pending = applyAction(state, 'alice', { type: 'play', cardId: 'a' }, 0)
    const aliceOffline = setPlayerConnection(pending, 'alice', false, 1000)
    const allOffline = setPlayerConnection(aliceOffline, 'bob', false, 2000)
    const expired = tick(allOffline, 5000)
    expect(expired.phase).toBe('turn')
    expect(expired.hands.alice).toHaveLength(3)
    expect(expired.disconnectDeadline).toBeNull()
  })

  it('ranks the winner first and gives equal counts the same position', () => {
    const state = game()
    state.players = [...state.players, { id: 'casey', name: 'Casey', color: '#1b5e20', connected: true }]
    state.hands.alice = []
    state.hands.bob = [card('b', 'blue', 'number', 1)]
    state.hands.casey = [card('c', 'green', 'number', 1)]
    state.phase = 'finished'
    state.winnerId = 'alice'
    expect(standings(state)).toEqual([
      { playerId: 'alice', cardCount: 0, position: 1 },
      { playerId: 'bob', cardCount: 1, position: 2 },
      { playerId: 'casey', cardCount: 1, position: 2 },
    ])
  })
})
