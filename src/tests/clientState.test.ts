import { describe, expect, it } from 'vitest'
import { publicGame, startGame } from '../games/color-clash/logic'
import type { Player } from '../games/color-clash/types'
import { applyGame, applyHand, applyLobby, initialClientState } from '../platform/lib/clientState'

const players: Player[] = [
  { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', connected: true },
  { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', connected: true },
]

describe('client snapshot ordering', () => {
  it('ignores stale snapshots and clears private state for the next game', () => {
    const game = publicGame(startGame(players))
    const hand = { gameId: game.gameId, version: game.version, cards: [], playableCardIds: [] }
    let state = applyLobby(initialClientState(), { revision: 1, gameId: game.gameId, members: [] })
    state = applyGame(state, { ...game, version: 3 })
    state = applyHand(state, { ...hand, version: 3 })
    expect(applyGame(state, { ...game, version: 2 })).toBe(state)
    expect(applyHand(state, { ...hand, version: 2 })).toBe(state)
    expect(applyLobby(state, { revision: 1, gameId: null, members: [] })).toBe(state)
    const next = applyLobby(state, { revision: 2, gameId: crypto.randomUUID(), members: [] })
    expect(next.game).toBeNull()
    expect(next.hand).toBeNull()
    expect(applyGame(next, game)).toBe(next)
    expect(applyHand(next, hand)).toBe(next)
  })

  it('keeps independently ordered public and private versions visible to synchronization logic', () => {
    const game = publicGame(startGame(players))
    let state = applyLobby(initialClientState(), { revision: 1, gameId: game.gameId, members: [] })
    state = applyHand(state, { gameId: game.gameId, version: 2, cards: [], playableCardIds: [] })
    state = applyGame(state, game)
    expect(state.hand?.version).toBe(2)
    expect(state.game?.version).toBe(1)
  })
})
