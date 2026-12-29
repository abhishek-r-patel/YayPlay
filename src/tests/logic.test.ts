import { describe, expect, it, vi } from 'vitest'
import * as deck from '../games/yuno/deck'
import {
  applyAction, cardPoints, challengeRevealFor, disqualifyPlayer, expireChallenge, finalPlacements,
  isPlayable, playableCardIds, publicGame, setPlayerConnection, standings, startGame,
  startNextRound, tick,
} from '../games/yuno/logic'
import type { Card, GameState, Player } from '../games/yuno/types'

const players: Player[] = [
  { id: 'alice', name: 'Alice', color: '#b71c1c', connected: true },
  { id: 'bob', name: 'Bob', color: '#0d47a1', connected: true },
  { id: 'casey', name: 'Casey', color: '#1b5e20', connected: true },
]
const card = (id: string, color: Card['color'], kind: Card['kind'], value?: number): Card =>
  ({ id, color, kind, ...(value === undefined ? {} : { value }) })

function game(): GameState {
  return {
    gameId: 'game', version: 1, round: 1, dealer: 0,
    matchFormat: 'classic-500', finishedOrder: [],
    players: structuredClone(players), eligiblePlayerIds: players.map((player) => player.id),
    scores: { alice: 0, bob: 0, casey: 0 }, dqPlayerIds: [],
    current: 1, direction: 1, phase: 'turn',
    hands: {
      alice: [card('a', 'red', 'number', 4), card('b', 'blue', 'number', 3)],
      bob: [card('d', 'green', 'number', 9), card('e', 'red', 'number', 2)],
      casey: [card('f', 'yellow', 'number', 6)],
    },
    drawPile: [
      card('draw1', 'yellow', 'number', 2),
      card('draw2', 'blue', 'number', 2),
      card('draw3', 'red', 'number', 8),
    ],
    discard: [card('top', 'red', 'number', 3)], activeColor: 'red',
    pendingEffect: null, drawnChoice: null, challenge: null, challengeReveal: null, lastCard: null,
    roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
    turnDurationMs: null, turnRemainingMs: null, turnDeadline: null,
    disconnectDeadline: null, disconnectRemainingMs: null,
  }
}

describe('yUno 108-card rules', () => {
  it('deals seven cards for 2-10 players and always redraws Wild Draw Four as the opener', () => {
    const state = startGame(players, { dealer: 0 })
    expect(state.hands.alice?.length ?? 0).toBeGreaterThanOrEqual(7)
    expect(state.hands.bob?.length ?? 0).toBeGreaterThanOrEqual(7)
    expect(state.discard[0]?.kind).not.toBe('wild4')
    const held = Object.values(state.hands).flat().length
    expect(state.drawPile.length + held + state.discard.length).toBe(108)

    const ten = Array.from({ length: 10 }, (_, index) => ({
      id: `player-${index}`, name: `Player ${index}`, color: '#b71c1c', connected: true,
    }))
    const tenState = startGame(ten)
    expect(Object.values(tenState.hands).flat().length).toBeGreaterThanOrEqual(70)
    expect(Object.values(tenState.hands).flat().length).toBeLessThanOrEqual(72)
    expect(() => startGame([...ten, { id: 'extra', name: 'Extra', color: '#b71c1c', connected: true }]))
      .toThrow('2–10')
  })

  it('matches color, value or action, while Wild Draw Four remains challengeable', () => {
    const top = card('top', 'red', 'number', 3)
    expect(isPlayable(card('a', 'red', 'number', 8), top, 'red')).toBe(true)
    expect(isPlayable(card('a', 'blue', 'number', 3), top, 'red')).toBe(true)
    expect(isPlayable(card('a', 'blue', 'skip'), card('t', 'red', 'skip'), 'red')).toBe(true)
    expect(isPlayable(card('wild4', null, 'wild4'), card('other', 'green', 'number', 7), 'green')).toBe(true)
  })

  it('applies opening action cards before the first turn', () => {
    const dealCards = Array.from({ length: players.length * 7 }, (_, index) =>
      card(`deal-${index}`, 'blue', 'number', index % 10))
    const draw2 = card('open', 'red', 'draw2')
    vi.spyOn(deck, 'createDeck').mockReturnValue([
      ...dealCards, draw2, card('penalty-1', 'green', 'number', 1), card('penalty-2', 'green', 'number', 2),
    ])
    vi.spyOn(deck, 'shuffle').mockImplementation((items) => [...items])
    try {
      const drawTwo = startGame(players, { dealer: 0, now: 0 })
      expect(drawTwo.hands.bob).toHaveLength(9)
      expect(drawTwo.current).toBe(2)
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('waits for the player after the dealer to choose an opening Wild color', () => {
    const dealCards = Array.from({ length: players.length * 7 }, (_, index) =>
      card(`deal-${index}`, 'blue', 'number', index % 10))
    vi.spyOn(deck, 'createDeck').mockReturnValue([...dealCards, card('open', null, 'wild')])
    vi.spyOn(deck, 'shuffle').mockImplementation((items) => [...items])
    try {
      const state = startGame(players, { dealer: 0, now: 0 })
      expect(state.phase).toBe('opening')
      expect(state.current).toBe(1)
      expect(() => applyAction(state, 'alice', { type: 'choose-color', color: 'blue' }, 1)).toThrow('not your turn')
      const next = applyAction(state, 'bob', { type: 'choose-color', color: 'blue' }, 1)
      expect(next.activeColor).toBe('blue')
      expect(next.phase).toBe('turn')
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('lets a player play the newly drawn card or keep it, without playing a different card', () => {
    const state = game()
    state.drawPile = [card('drawn', 'red', 'number', 9)]
    const choice = applyAction(state, 'bob', { type: 'draw' }, 100)
    expect(choice.phase).toBe('draw-choice')
    expect(choice.drawnChoice?.card.id).toBe('drawn')
    expect(playableCardIds(choice, 'bob')).toEqual(['drawn'])
    expect(() => applyAction(choice, 'bob', { type: 'play', cardId: 'e' }, 101)).toThrow('drawn card or keep it')
    const played = applyAction(choice, 'bob', { type: 'play-drawn' }, 101)
    expect(played.current).toBe(2)
    expect(played.hands.bob).toHaveLength(2)
  })

  it('does not penalize a last-card player automatically and allows another player to catch', () => {
    const state = game()
    state.hands.bob = [card('play', 'red', 'number', 8), card('left', 'blue', 'number', 2)]
    const afterPlay = applyAction(state, 'bob', { type: 'play', cardId: 'play' }, 100)
    expect(afterPlay.hands.bob).toHaveLength(1)
    expect(afterPlay.phase).toBe('turn')
    expect(afterPlay.lastCard?.playerId).toBe('bob')
    const caught = applyAction(afterPlay, 'alice', { type: 'catch' }, 101)
    expect(caught.hands.bob).toHaveLength(3)
    expect(caught.lastCard).toBeNull()
  })

  it('closes the catch window on the next player’s first valid move and accepts a timely self call', () => {
    const state = game()
    state.hands.bob = [card('play', 'red', 'number', 8), card('left', 'blue', 'number', 2)]
    const afterPlay = applyAction(state, 'bob', { type: 'play', cardId: 'play' }, 100)
    const called = applyAction(afterPlay, 'bob', { type: 'call' }, 101)
    expect(called.lastCard).toBeNull()
    const nextMove = applyAction(afterPlay, 'casey', { type: 'draw' }, 101)
    expect(nextMove.lastCard).toBeNull()
    expect(() => applyAction(nextMove, 'alice', { type: 'catch' }, 102)).toThrow('no last-card')
  })

  it('handles a correct Wild Draw Four challenge privately and gives the challenger the turn', () => {
    const state = game()
    state.hands.bob = [card('wild4', null, 'wild4'), card('red', 'red', 'number', 7)]
    state.drawPile = Array.from({ length: 8 }, (_, index) => card(`d${index}`, 'blue', 'number', index))
    state.current = 1
    const challenged = applyAction(state, 'bob', { type: 'play', cardId: 'wild4', color: 'green' }, 100)
    expect(challenged.phase).toBe('challenge')
    expect(challenged.challenge?.legal).toBe(false)
    const resolved = applyAction(challenged, 'casey', { type: 'challenge-draw-four' }, 101)
    expect(resolved.hands.bob).toHaveLength(5)
    expect(resolved.hands.casey).toHaveLength(1)
    expect(resolved.current).toBe(2)
    expect(challengeRevealFor(resolved, 'casey')?.outcome).toBe('guilty')
    expect(challengeRevealFor(resolved, 'alice')).toBeNull()
    expect(publicGame(resolved)).not.toHaveProperty('challengeReveal')
  })

  it('gives six cards and skips the challenger after an incorrect challenge', () => {
    const state = game()
    state.hands.bob = [card('wild4', null, 'wild4'), card('blue', 'blue', 'number', 7)]
    state.drawPile = Array.from({ length: 8 }, (_, index) => card(`d${index}`, 'blue', 'number', index))
    const challenged = applyAction(state, 'bob', { type: 'play', cardId: 'wild4', color: 'green' }, 100)
    expect(challenged.challenge?.legal).toBe(true)
    const resolved = applyAction(challenged, 'casey', { type: 'challenge-draw-four' }, 101)
    expect(resolved.hands.casey).toHaveLength(7)
    expect(resolved.current).toBe(0)
    expect(challengeRevealFor(resolved, 'casey')?.outcome).toBe('not-guilty')
  })

  it('automatically accepts after 60 seconds', () => {
    const state = game()
    state.hands.bob = [card('wild4', null, 'wild4'), card('blue', 'blue', 'number', 7)]
    const challenged = applyAction(state, 'bob', { type: 'play', cardId: 'wild4', color: 'green' }, 1000)
    const accepted = expireChallenge(challenged, 61_000)
    expect(accepted.hands.casey).toHaveLength(5)
    expect(accepted.current).toBe(0)
    expect(challengeRevealFor(accepted, 'casey')).toBeNull()
  })

  it('settles a final Wild Draw Four after acceptance, failed challenge or timeout', () => {
    const resolve = (decision: 'accept' | 'challenge' | 'timeout') => {
      const state = game()
      state.hands.bob = [card('wild4', null, 'wild4')]
      state.hands.casey = [card('left', 'blue', 'number', 9)]
      state.drawPile = Array.from({ length: 8 }, (_, index) => card(`d${index}`, 'blue', 'number', index))
      const challenged = applyAction(state, 'bob', { type: 'play', cardId: 'wild4', color: 'green' }, 100)
      if (decision === 'timeout') return expireChallenge(challenged, challenged.challenge!.deadline)
      return applyAction(
        challenged,
        'casey',
        { type: decision === 'accept' ? 'accept-draw-four' : 'challenge-draw-four' },
        101,
      )
    }

    for (const decision of ['accept', 'challenge', 'timeout'] as const) {
      const result = resolve(decision)
      expect(result.phase).toBe('round-ended')
      expect(result.roundWinnerId).toBe('bob')
      expect(result.challenge).toBeNull()
      expect(result.pendingEffect).toBeNull()
    }
  })

  it('resolves action penalties before scoring the round and keeps a 500-point match winner', () => {
    const state = game()
    state.players = state.players.slice(0, 2)
    state.eligiblePlayerIds = ['alice', 'bob']
    state.hands = {
      alice: [card('draw2', 'red', 'draw2'), card('wild', null, 'wild')],
      bob: [card('number', 'blue', 'number', 9), card('wild-bob', null, 'wild')],
    }
    state.scores = { alice: 490, bob: 0 }
    state.current = 0
    state.drawPile = [card('x', 'green', 'number', 1), card('y', 'green', 'number', 2)]
    state.hands.alice = [card('draw2', 'red', 'draw2')]
    const won = applyAction(state, 'alice', { type: 'play', cardId: 'draw2' }, 100)
    expect(won.phase).toBe('finished')
    expect(won.winnerId).toBe('alice')
    expect(won.hands.bob).toHaveLength(4)
    expect(won.roundPoints).toBe(62)
    expect(won.scores.alice).toBe(552)
  })

  it('scores card values, rotates the dealer and preserves scores between rounds', () => {
    const state = game()
    state.phase = 'round-ended'
    state.roundWinnerId = 'alice'
    state.roundPoints = 70
    state.scores = { alice: 120, bob: 30, casey: 10 }
    const next = startNextRound(state, 200)
    expect(next.round).toBe(2)
    expect(next.dealer).toBe(1)
    expect(next.scores).toEqual(state.scores)
    expect(next.phase).not.toBe('round-ended')
  })

  it('marks DQ only between rounds and awards a room-only walkover to one remaining player', () => {
    const state = game()
    state.phase = 'round-ended'
    state.eligiblePlayerIds = ['alice', 'bob']
    state.dqPlayerIds = ['casey']
    const won = disqualifyPlayer(state, 'bob', 1)
    expect(won.phase).toBe('finished')
    expect(won.winnerId).toBe('alice')
    expect(won.walkover).toBe(true)
    expect(won.dqPlayerIds).toEqual(['casey', 'bob'])
  })

  it('does not deal to DQ players or include their cards in the next round', () => {
    const state = game()
    state.phase = 'round-ended'
    state.roundWinnerId = 'alice'
    state.roundPoints = 20
    state.dqPlayerIds = ['casey']
    state.eligiblePlayerIds = ['alice', 'bob']
    state.players.find((player) => player.id === 'casey')!.dq = true
    const next = startNextRound(state, 200)
    expect(next.hands.casey).toEqual([])
    expect(next.hands.alice!.length).toBeGreaterThanOrEqual(7)
    expect(next.hands.bob!.length).toBeGreaterThanOrEqual(7)
    expect(next.eligiblePlayerIds).toEqual(['alice', 'bob'])
  })

  it('closes the catch window when the same player moves again after a two-player action', () => {
    const two = { ...game(), players: players.slice(0, 2), eligiblePlayerIds: ['alice', 'bob'] }
    two.hands = {
      alice: [card('reverse', 'red', 'reverse'), card('left', 'blue', 'number', 2)],
      bob: [card('other', 'blue', 'number', 3)],
    }
    two.current = 0
    const after = applyAction(two, 'alice', { type: 'play', cardId: 'reverse' }, 100)
    expect(after.lastCard?.playerId).toBe('alice')
    expect(after.current).toBe(0)
    const moved = applyAction(after, 'alice', { type: 'draw' }, 101)
    expect(moved.lastCard).toBeNull()
  })

  it('uses official card point values and hides all private state publicly', () => {
    expect(cardPoints(card('n', 'red', 'number', 9))).toBe(9)
    expect(cardPoints(card('s', 'blue', 'skip'))).toBe(20)
    expect(cardPoints(card('w', null, 'wild'))).toBe(50)
    const visible = publicGame(game())
    expect(visible).not.toHaveProperty('hands')
    expect(visible).not.toHaveProperty('challenge')
    expect(visible).not.toHaveProperty('drawPile')
  })

  it('orders totals by points and supports tied totals', () => {
    const state = game()
    state.scores = { alice: 200, bob: 200, casey: 0 }
    expect(standings(state).map((entry) => [entry.playerId, entry.position])).toEqual([
      ['alice', 1], ['bob', 1], ['casey', 3],
    ])
  })

  it('keeps tied final totals tied and DQ players unplaced for settlement', () => {
    const state = game()
    state.phase = 'finished'
    state.winnerId = 'alice'
    state.players.push({ id: 'dave', name: 'Dave', color: '#7b1fa2', connected: true, dq: true })
    state.scores = { alice: 520, bob: 200, casey: 200, dave: 100 }
    state.dqPlayerIds = ['dave']
    expect(finalPlacements(state)).toEqual([
      { playerId: 'alice', placement: 1, disqualified: false, points: 520 },
      { playerId: 'bob', placement: 2, disqualified: false, points: 200 },
      { playerId: 'casey', placement: 2, disqualified: false, points: 200 },
      { playerId: 'dave', placement: null, disqualified: true, points: 100 },
    ])
  })

  it('marks all other finishers DQ for a walkover result', () => {
    const state = game()
    state.phase = 'finished'
    state.winnerId = 'alice'
    state.walkover = true
    state.dqPlayerIds = ['bob', 'casey']
    expect(finalPlacements(state)).toEqual([
      { playerId: 'alice', placement: 1, disqualified: false, points: 0 },
      { playerId: 'bob', placement: null, disqualified: true, points: 0 },
      { playerId: 'casey', placement: null, disqualified: true, points: 0 },
    ])
  })

  it('pauses timers on disconnect and closes a catch after an automatic skip', () => {
    const state = game()
    state.turnDurationMs = 30_000
    state.turnRemainingMs = 30_000
    state.turnDeadline = 30_000
    const disconnected = setPlayerConnection(state, 'bob', false, 10_000)
    expect(disconnected.turnDeadline).toBeNull()
    expect(disconnected.disconnectDeadline).toBe(70_000)
    const reconnected = setPlayerConnection(disconnected, 'bob', true, 20_000)
    expect(reconnected.turnDeadline).toBe(40_000)
    state.lastCard = { playerId: 'alice', sinceVersion: 1 }
    expect(tick(reconnected, 40_000).lastCard).toBeNull()
  })

  it('skips the next eligible player rather than an already ineligible player', () => {
    const state = game()
    state.players.push({ id: 'dave', name: 'Dave', color: '#7b1fa2', connected: true })
    state.eligiblePlayerIds = ['alice', 'casey', 'dave']
    state.players.find((player) => player.id === 'bob')!.dq = true
    state.dqPlayerIds = ['bob']
    state.current = 0
    state.hands.alice = [card('skip', 'red', 'skip'), card('a2', 'blue', 'number', 1)]
    const afterSkip = applyAction(state, 'alice', { type: 'play', cardId: 'skip' }, 100)
    expect(afterSkip.players[afterSkip.current]?.id).toBe('dave')
  })

  it('preserves the last-card opportunity when a one-card player plays a drawn card', () => {
    const state = game()
    state.hands.bob = [card('only', 'blue', 'number', 7)]
    state.drawPile = [card('drawn', 'red', 'number', 9)]
    const choice = applyAction(state, 'bob', { type: 'draw' }, 100)
    expect(choice.phase).toBe('draw-choice')
    const played = applyAction(choice, 'bob', { type: 'play-drawn' }, 101)
    expect(played.hands.bob).toHaveLength(1)
    expect(played.lastCard?.playerId).toBe('bob')
  })

  it('handles deck exhaustion safely when discard only has the top card', () => {
    const state = game()
    state.drawPile = []
    state.discard = [card('top', 'red', 'number', 3)]
    state.hands.bob = [card('b1', 'green', 'number', 9)]
    const after = applyAction(state, 'bob', { type: 'draw' }, 100)
    expect(after.hands.bob).toHaveLength(1)
    expect(after.drawPile).toHaveLength(0)
    expect(after.discard).toHaveLength(1)
    expect(after.current).toBe(2)
  })

  it('reshuffles discard into draw pile without losing or duplicating the top card', () => {
    const state = game()
    state.drawPile = []
    state.discard = [
      card('d1', 'yellow', 'number', 1),
      card('d2', 'green', 'number', 4),
      card('top', 'red', 'number', 3),
    ]
    const after = applyAction(state, 'bob', { type: 'draw' }, 100)
    expect(after.discard).toEqual([card('top', 'red', 'number', 3)])
    expect(after.hands.bob!.length + after.drawPile.length).toBe(4)
  })

  it('closes an active last-card opportunity when tick expires the turn', () => {
    const state = game()
    state.turnDurationMs = 30_000
    state.turnRemainingMs = 30_000
    state.turnDeadline = 30_000
    state.lastCard = { playerId: 'alice', sinceVersion: 1 }
    const expired = tick(state, 30_000)
    expect(expired.lastCard).toBeNull()
    expect(expired.current).toBe(2)
  })

  it('rejects wild4 without a chosen color without mutating state', () => {
    const state = game()
    state.hands.bob = [card('wild4', null, 'wild4'), card('b2', 'blue', 'number', 7)]
    const before = structuredClone(state)
    expect(() => applyAction(state, 'bob', { type: 'play', cardId: 'wild4' }, 100)).toThrow('Choose a color')
    expect(state).toEqual(before)
  })

  it('handles opening reverse and skip before the first turn', () => {
    const dealCards = Array.from({ length: players.length * 7 }, (_, index) =>
      card(`deal-${index}`, 'blue', 'number', index % 10))
    const spyDeck = vi.spyOn(deck, 'createDeck')
    const spyShuffle = vi.spyOn(deck, 'shuffle').mockImplementation((items) => [...items])
    try {
      spyDeck.mockReturnValue([...dealCards, card('open-rev', 'red', 'reverse')])
      const rev = startGame(players, { dealer: 0, now: 0 })
      expect(rev.direction).toBe(-1)
      expect(rev.current).toBe(0)

      spyDeck.mockReturnValue([...dealCards, card('open-skip', 'red', 'skip')])
      const skip = startGame(players, { dealer: 0, now: 0 })
      expect(skip.direction).toBe(1)
      expect(skip.current).toBe(2)
    } finally {
      spyDeck.mockRestore()
      spyShuffle.mockRestore()
    }
  })

  it('reverses direction cleanly in 3-player mode', () => {
    const state = game()
    state.hands.bob = [card('rev', 'red', 'reverse'), card('b2', 'blue', 'number', 1)]
    const after = applyAction(state, 'bob', { type: 'play', cardId: 'rev' }, 100)
    expect(after.direction).toBe(-1)
    expect(after.current).toBe(0)
  })
})
