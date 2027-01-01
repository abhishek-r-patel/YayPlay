import { describe, expect, it } from 'vitest'
import {
  BATTLESHIP_PLACE_MS, battleshipsModule, fleetCells, randomPlacements,
} from '../games/battleships/logic'
import { gameAdapters } from '../games/adapters'
import { games } from '../games/registry'
import { shiftTimestamps } from '../platform/lib/hostCheckpoint'

const players = ['p1', 'p2', 'p3'].map((id) => ({ id, name: id, color: '#b71c1c', avatarId: '01-cat' as const, connected: true }))

function start(gameId: string) {
  const mod = gameAdapters.get(gameId)!
  const entry = games.find((game) => game.id === gameId)!
  const settings = Object.fromEntries(entry.settings.map((setting) => [setting.key, setting.default]))
  if ('turnSeconds' in settings) settings.turnSeconds = 'off'
  const seats = players.slice(0, Math.max(mod.minPlayers, Math.min(mod.maxPlayers, 2)))
  return { mod, seats, state: mod.createState(`skip-${gameId}`, seats, settings, 1000) }
}

describe('skipping an away player', () => {
  it.each([
    'bluff-cheat', 'pass-the-poison', 'ludo-blitz', 'four-in-a-row', 'noughts-and-crosses',
    'dots-and-boxes', 'snakes-and-ladders',
  ])('%s moves on for the player it is waiting on, even with no turn timer', (gameId) => {
    const { mod, seats, state } = start(gameId)
    expect(mod.skipAway!(state, seats[1]!.id, 2000)).toBeNull()
    const next = mod.skipAway!(state, seats[0]!.id, 2000)
    expect(next).not.toBeNull()
    expect(mod.getVersion(next)).toBeGreaterThan(mod.getVersion(state))
  })

  it('make-21 bets the minimum for the away player only, once', () => {
    const { mod, seats, state } = start('make-21')
    const next = mod.skipAway!(state, seats[1]!.id, 2000)
    expect(next).not.toBeNull()
    expect(mod.skipAway!(next, seats[1]!.id, 2001)).toBeNull()
  })
})

describe('Battleships ship placement', () => {
  const settings = { fleetPreset: 'fast', turnSeconds: '30' }
  const sizes = [3, 2, 2]
  const manual = [{ r: 0, c: 0, horizontal: true }, { r: 1, c: 0, horizontal: true }, { r: 2, c: 0, horizontal: true }]

  it('rejects ships that overlap, leave the grid or are missing', () => {
    expect(fleetCells(sizes, manual)).toHaveLength(7)
    expect(fleetCells(sizes, [manual[0]!, manual[0]!, manual[2]!])).toBeNull()
    expect(fleetCells(sizes, [{ r: 0, c: 5, horizontal: true }, manual[1]!, manual[2]!])).toBeNull()
    expect(fleetCells(sizes, manual.slice(1))).toBeNull()
    expect(fleetCells(sizes, randomPlacements(sizes))).toHaveLength(7)
  })

  it('starts the battle once everyone has placed, and not before', () => {
    let state = battleshipsModule.createState('bs', players.slice(0, 2), settings, 0)
    expect(battleshipsModule.dispatch(state, 'p1', { type: 'fire', targetId: 'p2', r: 0, c: 0 }, 1).status).toBe('rejected')
    state = battleshipsModule.dispatch(state, 'p1', { type: 'place', ships: manual }, 1).state
    expect(state.stage).toBe('placing')
    expect(battleshipsModule.dispatch(state, 'p1', { type: 'place', ships: manual }, 2).status).toBe('rejected')
    state = battleshipsModule.dispatch(state, 'p2', { type: 'place', ships: manual }, 3).state
    expect(state).toMatchObject({ stage: 'battle', turnDeadline: 30_003 })
    expect(battleshipsModule.privateSnapshot(state, 'p1')!.data.ownShips).toEqual(fleetCells(sizes, manual))
  })

  it('places any missing fleet when time runs out', () => {
    const state = battleshipsModule.createState('bs', players.slice(0, 2), settings, 0)
    const result = battleshipsModule.advanceClock(state, BATTLESHIP_PLACE_MS)
    expect(result.state.stage).toBe('battle')
    expect(result.state.fleets.p1!.ships).toHaveLength(7)
    expect(result.state.fleets.p2!.ships).toHaveLength(7)
  })
})

describe('resume time shift', () => {
  it('moves timestamps and leaves other numbers alone', () => {
    const saved = { deadline: 1_700_000_000_000, scores: [10, 2_000_000], nested: { at: null, round: 3 } }
    expect(shiftTimestamps(saved, 5000)).toEqual({ ...saved, deadline: 1_700_000_005_000 })
  })
})
