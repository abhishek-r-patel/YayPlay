import { describe, expect, it } from 'vitest'
import { GameAuthority } from '../games/color-clash/authority'
import { startGame } from '../games/color-clash/logic'
import type { Player } from '../games/color-clash/types'

const players: Player[] = [
  { id: 'alice', name: 'Alice', color: '#b71c1c', connected: true },
  { id: 'bob', name: 'Bob', color: '#0d47a1', connected: true },
]

function setup() {
  const state = startGame(players, { now: 0 })
  state.current = 0
  return new GameAuthority(state)
}

describe('host game authority', () => {
  it('does not draw twice when an action is retried', () => {
    const host = setup()
    const before = host.snapshot()
    const action = { actionId: crypto.randomUUID(), gameId: before.gameId, expectedVersion: before.version, action: { type: 'draw' as const } }
    const result = host.dispatch('alice', 'player', action, 1000)
    const after = host.snapshot()
    expect(result.status).toBe('accepted')
    expect(host.dispatch('alice', 'player', action, 1001)).toEqual(result)
    expect(host.snapshot()).toEqual(after)
    expect(after.hands.alice).toHaveLength(8)
  })

  it('rejects spectators, stale actions and reuse of an ID with different data', () => {
    const host = setup()
    const state = host.snapshot()
    const action = { actionId: crypto.randomUUID(), gameId: state.gameId, expectedVersion: state.version, action: { type: 'draw' as const } }
    expect(host.dispatch('bob', 'spectator', action, 0).status).toBe('rejected')
    expect(host.dispatch('alice', 'player', { ...action, actionId: crypto.randomUUID(), expectedVersion: 0 }, 0).status).toBe('rejected')
    expect(host.dispatch('alice', 'player', action, 1).status).toBe('accepted')
    expect(host.dispatch('alice', 'player', { ...action, action: { type: 'call' } }, 2).reason).toMatch(/reused/i)
  })

  it('rejects actions for a different game and enforces the burst limit', () => {
    const host = setup()
    const state = host.snapshot()
    const action = { gameId: crypto.randomUUID(), expectedVersion: state.version, action: { type: 'draw' as const } }
    for (let i = 0; i < 4; i++) {
      expect(host.dispatch('alice', 'player', { ...action, actionId: crypto.randomUUID() }, 0).reason).toMatch(/game/i)
    }
    expect(host.dispatch('alice', 'player', { ...action, actionId: crypto.randomUUID() }, 0).reason).toMatch(/many/i)
    expect(host.dispatch('alice', 'player', { ...action, actionId: crypto.randomUUID() }, 500).reason).toMatch(/game/i)
  })

  it('returns a cached confirmation even when the action rate limit is exhausted', () => {
    const host = setup()
    const state = host.snapshot()
    const action = { actionId: crypto.randomUUID(), gameId: state.gameId, expectedVersion: state.version, action: { type: 'draw' as const } }
    const accepted = host.dispatch('alice', 'player', action, 0)
    for (let index = 0; index < 3; index++) {
      host.dispatch('alice', 'player', { ...action, actionId: crypto.randomUUID() }, 0)
    }
    expect(host.dispatch('alice', 'player', action, 0)).toEqual(accepted)
    expect(host.snapshot().hands.alice).toHaveLength(8)
    const throttled = { ...action, actionId: crypto.randomUUID() }
    const rejection = host.dispatch('alice', 'player', throttled, 0)
    expect(rejection.reason).toMatch(/many/i)
    expect(host.dispatch('alice', 'player', throttled, 1000)).toEqual(rejection)
  })

  it('rejects malformed or oversized outside input before applying it', () => {
    const host = setup()
    const state = host.snapshot()
    const base = { actionId: crypto.randomUUID(), gameId: state.gameId, expectedVersion: state.version }
    expect(() => host.dispatch('alice', 'player', { ...base, action: { type: 'draw', extra: true } }, 0)).toThrow('Invalid action')
    expect(() => host.dispatch('alice', 'player', { ...base, action: { type: 'play', cardId: 'x'.repeat(9000) } }, 0)).toThrow('Invalid action')
    expect(host.snapshot()).toEqual(state)
  })
})
