import { describe, expect, it } from 'vitest'
import { applyAction, finalPlacements, startGame } from '../games/yuno/logic'
import type { Card, GameState, Player } from '../games/yuno/types'

function makePlayers(names: string[]): Player[] {
  return names.map((name) => ({
    id: `p-${name.toLowerCase()}`,
    name,
    color: '#00A492',
    connected: true,
  }))
}

function forceSingleCardWin(state: GameState, playerId: string, card: Card): GameState {
  const next = structuredClone(state)
  next.phase = 'turn'
  next.current = next.players.findIndex((p) => p.id === playerId)
  next.discard.push({ id: `top-${next.version}`, color: card.color ?? 'red', kind: 'number', value: 1 })
  next.activeColor = card.color ?? 'red'
  next.hands[playerId] = [card]
  return next
}

describe('yUno match formats', () => {
  it('finishes immediately after 1 round in quick-game mode', () => {
    const players = makePlayers(['A', 'B', 'C'])
    let state = startGame(players, { matchFormat: 'quick-game', dealer: 0, now: 1000 })
    state = forceSingleCardWin(state, 'p-b', { id: 'win-b', color: 'red', kind: 'number', value: 1 })
    const done = applyAction(state, 'p-b', { type: 'play', cardId: 'win-b' }, 2000)
    expect(done.phase).toBe('finished')
    expect(done.winnerId).toBe('p-b')
    expect(done.scores['p-b']).toBeGreaterThan(0)
  })

  it('keeps classic-500 in round-ended when score is below 500', () => {
    const players = makePlayers(['A', 'B'])
    let state = startGame(players, { dealer: 0, now: 1000 })
    state.hands['p-a'] = [{ id: 'a1', color: 'blue', kind: 'number', value: 2 }]
    state = forceSingleCardWin(state, 'p-b', { id: 'win-b', color: 'red', kind: 'number', value: 1 })
    const done = applyAction(state, 'p-b', { type: 'play', cardId: 'win-b' }, 2000)
    expect(done.phase).toBe('round-ended')
    expect(done.winnerId).toBeNull()
  })

  it('plays continuously skipping finished players in full-podium mode (A,B,C,D,E)', () => {
    const players = makePlayers(['A', 'B', 'C', 'D', 'E'])
    let state = startGame(players, { matchFormat: 'full-podium', dealer: 0, now: 1000 })
    state.direction = 1

    // C finishes 1st -> next turn goes directly to D (skipping C), no re-deal.
    state = forceSingleCardWin(state, 'p-c', { id: 'win-c', color: 'red', kind: 'number', value: 1 })
    state = applyAction(state, 'p-c', { type: 'play', cardId: 'win-c' }, 2000)
    expect(state.phase).toBe('turn')
    expect(state.round).toBe(1)
    expect(state.finishedOrder).toEqual(['p-c'])
    expect(state.players[state.current]?.id).toBe('p-d')

    // A finishes 2nd -> next turn goes directly to B (skipping C and A).
    state = forceSingleCardWin(state, 'p-a', { id: 'win-a', color: 'red', kind: 'number', value: 1 })
    state = applyAction(state, 'p-a', { type: 'play', cardId: 'win-a' }, 3000)
    expect(state.phase).toBe('turn')
    expect(state.round).toBe(1)
    expect(state.finishedOrder).toEqual(['p-c', 'p-a'])
    expect(state.players[state.current]?.id).toBe('p-b')

    // E finishes 3rd -> B and D remain.
    state = forceSingleCardWin(state, 'p-e', { id: 'win-e', color: 'red', kind: 'number', value: 1 })
    state = applyAction(state, 'p-e', { type: 'play', cardId: 'win-e' }, 4000)
    expect(state.phase).toBe('turn')
    expect(state.finishedOrder).toEqual(['p-c', 'p-a', 'p-e'])
    expect(state.players[state.current]?.id).toBe('p-b')

    // B finishes 4th -> D automatically takes 5th (Last) and match finishes.
    state = forceSingleCardWin(state, 'p-b', { id: 'win-b', color: 'red', kind: 'number', value: 1 })
    state = applyAction(state, 'p-b', { type: 'play', cardId: 'win-b' }, 5000)
    expect(state.phase).toBe('finished')
    expect(state.winnerId).toBe('p-c')
    expect(state.finishedOrder).toEqual(['p-c', 'p-a', 'p-e', 'p-b', 'p-d'])
    expect(state.scores['p-c']).toBe(4)
    expect(state.scores['p-a']).toBe(3)
    expect(state.scores['p-e']).toBe(2)
    expect(state.scores['p-b']).toBe(1)
    expect(state.scores['p-d']).toBe(0)

    const placements = finalPlacements(state)
    expect(placements.find((p) => p.playerId === 'p-c')?.placement).toBe(1)
    expect(placements.find((p) => p.playerId === 'p-d')?.placement).toBe(5)
  })
})
