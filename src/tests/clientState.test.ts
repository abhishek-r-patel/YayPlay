import { describe, expect, it } from 'vitest'
import { publicGame, startGame } from '../games/yuno/logic'
import type { Player } from '../games/yuno/types'
import { applyGame, applyHand, applyLobby, applyStandings, initialClientState } from '../platform/lib/clientState'

const players: Player[] = [
  { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', connected: true },
  { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', avatarId: '02-dog', connected: true },
]

describe('client snapshot ordering', () => {
  it('ignores stale snapshots and clears private state for the next game', () => {
    const game = publicGame(startGame(players))
    const hand = {
      gameId: game.gameId, version: game.version, cards: [], playableCardIds: [],
      drawnCardId: null, challengeReveal: null,
    }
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
    state = applyHand(state, {
      gameId: game.gameId, version: 2, cards: [], playableCardIds: [],
      drawnCardId: null, challengeReveal: null,
    })
    state = applyGame(state, game)
    expect(state.hand?.version).toBe(2)
    expect(state.game?.version).toBe(1)
  })

  it('rejects delayed equal-revision room standings', () => {
    const old = { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat' as const, wins: 1 }
    const updated = { ...old, wins: 2 }
    let state = applyStandings(initialClientState(), 3, [old])
    state = applyStandings(state, 4, [updated])
    expect(applyStandings(state, 3, [old])).toBe(state)
    expect(applyStandings(state, 4, [old])).toBe(state)
    expect(state.standings[0]?.wins).toBe(2)
  })
})
