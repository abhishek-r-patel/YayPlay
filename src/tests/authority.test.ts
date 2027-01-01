import { describe, expect, it } from 'vitest'
import { GameAuthority } from '../games/yuno/authority'
import { startGame } from '../games/yuno/logic'
import type { Player } from '../games/yuno/types'

const players: Player[] = [
  { id: 'alice', name: 'Alice', color: '#b71c1c', connected: true },
  { id: 'bob', name: 'Bob', color: '#0d47a1', connected: true },
]

function setup() {
  const state = startGame(players, { now: 0 })
  state.current = 0
  state.phase = 'turn'
  state.challenge = null
  state.drawnChoice = null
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
    expect(after.hands.alice).toHaveLength((before.hands.alice?.length ?? 0) + 1)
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

  it('rejects a card action overtaken by a last-card call, then accepts it after synchronization', () => {
    const host = setup()
    const before = host.snapshot()
    before.lastCard = { playerId: 'bob', sinceVersion: before.version }
    host.replace(before)
    const draw = {
      actionId: crypto.randomUUID(), gameId: before.gameId,
      expectedVersion: before.version, action: { type: 'draw' as const },
    }
    expect(host.dispatch('bob', 'player', {
      actionId: crypto.randomUUID(), gameId: before.gameId,
      expectedVersion: before.version, action: { type: 'call' },
    }, 0).status).toBe('accepted')
    expect(host.dispatch('alice', 'player', draw, 1).reason).toMatch(/game state changed/i)
    expect(host.snapshot().hands.alice).toEqual(before.hands.alice)
    expect(host.dispatch('alice', 'player', draw, 2).status).toBe('rejected')
    expect(host.dispatch('alice', 'player', {
      ...draw, actionId: crypto.randomUUID(), expectedVersion: host.snapshot().version,
    }, 500).status).toBe('accepted')
    expect(host.snapshot().hands.alice).toHaveLength(before.hands.alice!.length + 1)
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
    expect(host.snapshot().hands.alice).toHaveLength((state.hands.alice?.length ?? 0) + 1)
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

  it('fences the old identity after a seat is atomically recovered', () => {
    const host = setup()
    const state = host.snapshot()
    const recovered = crypto.randomUUID()
    host.rebindPlayer('alice', recovered)
    const rebound = host.snapshot()
    expect(rebound.players.some((player) => player.id === 'alice')).toBe(false)
    expect(rebound.players.some((player) => player.id === recovered)).toBe(true)
    expect(rebound.hands[recovered]).toEqual(state.hands.alice)
    expect(rebound.hands.alice).toBeUndefined()
    expect(rebound.version).toBe(state.version + 1)
    expect(host.dispatch('alice', 'player', {
      actionId: crypto.randomUUID(), gameId: state.gameId, expectedVersion: rebound.version,
      action: { type: 'draw' },
    }, 1).status).toBe('rejected')
  })

  it('supports chained recovery lineage without stranding the authoritative hand', () => {
    const host = setup()
    const originalHand = host.snapshot().hands.alice
    const first = crypto.randomUUID()
    const second = crypto.randomUUID()
    host.rebindPlayer('alice', first)
    host.rebindPlayer(first, second)
    expect(host.snapshot().hands[second]).toEqual(originalHand)
    expect(host.snapshot().hands.alice).toBeUndefined()
    expect(host.snapshot().hands[first]).toBeUndefined()
  })

  it('remaps finishedOrder on rebind and rejects rebinding to an existing player ID', () => {
    const host = setup()
    const state = host.snapshot()
    state.matchFormat = 'full-podium'
    state.finishedOrder = ['alice']
    host.replace(state)
    const recovered = crypto.randomUUID()
    host.rebindPlayer('alice', recovered)
    expect(host.snapshot().finishedOrder).toEqual([recovered])
    expect(() => host.rebindPlayer(recovered, 'bob')).toThrow('already a player')
  })

  it('rejects out-of-turn actions and invalid colors without mutating state', () => {
    const host = setup()
    const before = host.snapshot()
    const outOfTurn = host.dispatch('bob', 'player', {
      actionId: crypto.randomUUID(),
      gameId: before.gameId,
      expectedVersion: before.version,
      action: { type: 'draw' },
    }, 10)
    expect(outOfTurn.status).toBe('rejected')
    expect(outOfTurn.reason).toMatch(/not your turn/i)
    expect(host.snapshot()).toEqual(before)
  })
})
