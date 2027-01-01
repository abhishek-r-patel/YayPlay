import { describe, expect, it, vi } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import { CITY_SPACES, boardCell } from '../games/city-maharaja/board'
import { cityMaharajaModule, khabarDeck, rentFor, wealthFor, type CityState } from '../games/city-maharaja/logic'

function players(count: number): GamePlayer[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`, name: `Player ${index + 1}`, color: '#b71c1c', avatarId: '01-cat', connected: true,
  }))
}

function cityState(count = 3): CityState {
  return { ...cityMaharajaModule.createState('city-game', players(count), { rounds: '12', cardMix: 'friendly' }, 0), current: 0, stage: 'roll' }
}

function act(state: CityState, type: string, extra: Record<string, unknown> = {}, now = 1): CityState {
  const actor = state.stage === 'trade' ? state.trade!.to : state.current
  return cityMaharajaModule.dispatch(state, state.players[actor]!.id, { type, turn: state.turn, offerId: state.trade?.id, ...extra }, now).state
}

function finishGame(count: number): CityState {
  let state = cityMaharajaModule.createState(`auto-${count}`, players(count), { rounds: '12', turnSeconds: 'off', cardMix: count % 2 ? 'friendly' : 'risky' }, 0)
  for (let step = 0; step < 5000 && state.phase === 'playing'; step++) {
    const action = state.stage === 'jam' ? 'miss'
      : state.stage === 'roll' ? 'roll'
        : state.stage === 'buy' ? state.money[state.current]! >= (CITY_SPACES[state.positions[state.current]!]!.price ?? Infinity) ? 'buy' : 'decline'
          : state.stage === 'debt' ? 'liquidate'
            : state.stage === 'trade' ? 'decline'
              : 'end-turn'
    state = act(state, action, {}, step + 1)
    expect(state.money.every((money) => Number.isSafeInteger(money) && money >= 0)).toBe(true)
    expect(state.owners.every((owner) => owner === null || owner >= 0 && owner < count)).toBe(true)
  }
  return state
}

describe('City Maharaja rules', () => {
  it('maps all 28 spaces to different cells around one loop', () => {
    const cells = CITY_SPACES.map((_, index) => {
      const cell = boardCell(index)
      return `${cell.row},${cell.col}`
    })
    expect(new Set(cells).size).toBe(28)
    expect(boardCell(0)).toEqual({ row: 0, col: 0 })
    expect(boardCell(27)).toEqual({ row: 1, col: 0 })
  })

  it('keeps snapshots compact and public-only', () => {
    const state = cityState(6)
    expect(cityMaharajaModule.privateSnapshot(state, 'p1')).toBeNull()
    expect(JSON.stringify(cityMaharajaModule.publicSnapshot(state)).length).toBeLessThan(8000)
    expect(JSON.stringify(state).length).toBeLessThan(64 * 1024)
  })

  it('uses two 16-card packs made from 18 original Khabar cards', () => {
    const friendly = khabarDeck('friendly')
    const risky = khabarDeck('risky')
    expect(friendly).toHaveLength(16)
    expect(risky).toHaveLength(16)
    expect(new Set([...friendly.map((card) => card.text), ...risky.map((card) => card.text)]).size).toBe(18)
  })

  it('charges rent, builds a full set evenly and pays exactly to the owner', () => {
    let state = cityState()
    const owners = [...state.owners]
    owners[1] = 0
    owners[3] = 0
    state = { ...state, owners, stage: 'action', money: [120000, 120000, 120000] }
    state = act(state, 'build', { place: 1 })
    expect(state.buildings[1]).toBe(1)
    expect(cityMaharajaModule.dispatch(state, 'p1', { type: 'build', place: 1, turn: state.turn }, 2).status).toBe('rejected')
    state = act(state, 'build', { place: 3 }, 3)
    state = act(state, 'build', { place: 1 }, 4)
    expect(rentFor(state, 1)).toBe(4500)
    state = { ...state, current: 1, stage: 'roll', positions: [1, 27, 0] }
    const before = [...state.money]
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(((values: Uint32Array) => {
      values[0] = 0
      return values
    }) as typeof crypto.getRandomValues)
    state = act(state, 'roll', {}, 3)
    random.mockRestore()
    expect(state.money[0]! - before[0]!).toBe(4500)
    expect(state.money[1]! - before[1]!).toBe(10500)
  })

  it('does not finish the first round until the randomly selected table has taken a full lap', () => {
    let state: CityState = { ...cityState(), current: 2, roundSeatsLeft: [0, 1, 2], stage: 'action' }
    state = act(state, 'end-turn')
    expect(state.round).toBe(1)
    state = { ...state, stage: 'action' }
    state = act(state, 'end-turn')
    expect(state.round).toBe(1)
    state = { ...state, stage: 'action' }
    state = act(state, 'end-turn')
    expect(state.round).toBe(2)
    expect(state.current).toBe(2)
  })

  it('charges Monsoon repairs only for the drawing player’s buildings', () => {
    let state = cityState(2)
    const buildings = [...state.buildings]
    const owners = [...state.owners]
    owners[1] = 1
    buildings[1] = 1
    state = {
      ...state,
      owners,
      buildings,
      positions: [8, 0],
      stage: 'roll',
      cards: [{ text: 'Monsoon repairs cost ₹2,500 per building', effect: { type: 'per-building', amount: -2500 } }],
      money: [120000, 120000],
    }
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(((values: Uint32Array) => {
      values[0] = 0
      return values
    }) as typeof crypto.getRandomValues)
    state = act(state, 'roll')
    random.mockRestore()
    expect(state.money[0]).toBe(120000)
  })

  it('moves to Monsoon Jam and jams the next turn when Khabar sends you there', () => {
    let state = cityState(2)
    state = {
      ...state,
      positions: [8, 0],
      stage: 'roll',
      cards: [{ text: 'Stuck in Monsoon Jam', effect: { type: 'jam' } }],
    }
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(((values: Uint32Array) => {
      values[0] = 0
      return values
    }) as typeof crypto.getRandomValues)
    state = act(state, 'roll')
    random.mockRestore()
    expect(state.positions[0]).toBe(7)
    expect(state.jammed[0]).toBe(true)
  })

  it('does not expire a purchase while the turn timer is off', () => {
    let state: CityState = {
      ...cityMaharajaModule.createState('off', players(2), { turnSeconds: 'off' }, 0),
      current: 0,
      positions: [27, 0],
      stage: 'roll' as const,
    }
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(((values: Uint32Array) => {
      values[0] = 0
      return values
    }) as typeof crypto.getRandomValues)
    state = act(state, 'roll')
    random.mockRestore()
    expect(state.stage).toBe('buy')
    expect(state.deadline).toBeNull()
    expect(cityMaharajaModule.advanceClock(state, 1000000).state.stage).toBe('buy')
  })

  it('keeps the shuffled Khabar pack and remaining draw order through recovery', () => {
    let state = cityState()
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(((values: Uint32Array) => {
      values[0] = 0
      return values
    }) as typeof crypto.getRandomValues)
    const drawNext = () => {
      state = { ...state, stage: 'roll', positions: [8, 0, 0] }
      const expected = state.cards[0]!.text
      state = act(state, 'roll')
      expect(state.lastCard).toBe(expected)
    }
    for (let i = 0; i < 8; i++) drawNext()
    const saved = JSON.parse(JSON.stringify(state)) as CityState
    expect(saved.cards).toHaveLength(8)
    state = saved
    for (let i = 0; i < 8; i++) drawNext()
    random.mockRestore()
    expect(state.cards).toHaveLength(0)
  })

  it('starts a 60-second debt, then returns properties to the bank after bankruptcy', () => {
    let state = cityState(2)
    const owners = [...state.owners]
    owners[1] = 1
    state = {
      ...state,
      owners,
      positions: [1, 0],
      money: [1000, 120000],
      stage: 'debt',
      debt: { amount: 5000, creditor: 1 },
      deadline: 61000,
    }
    expect(cityMaharajaModule.advanceClock(state, 60000).state).toEqual(state)
    state = cityMaharajaModule.advanceClock(state, 61000).state
    expect(state.bankrupt[0]).toBe(true)
    expect(state.money[0]).toBe(0)
    expect(state.money[1]).toBe(121000)
    expect(state.owners[1]).toBe(1)
    expect(state.phase).toBe('finished')
    expect(state.version).toBeGreaterThan(0)
    expect(cityMaharajaModule.isWalkover(state)).toBe(false)
    expect(cityMaharajaModule.publicSnapshot(state).walkover).toBe(false)
  })

  it('bumps the state version when automatic liquidation pays a debt', () => {
    let state = cityState(2)
    const owners = [...state.owners]
    owners[27] = 0
    state = {
      ...state,
      owners,
      money: [0, 120000],
      stage: 'debt',
      debt: { amount: 5000, creditor: 1 },
      deadline: 60000,
      version: 7,
    }
    state = cityMaharajaModule.advanceClock(state, 60000).state
    expect(state.stage).toBe('action')
    expect(state.version).toBeGreaterThan(7)
    expect(state.money[0]).toBe(11000)
    expect(state.money[1]).toBe(125000)
    expect(state.owners[27]).toBeNull()
  })

  it('accepts or times out trades without losing money and carries the answerer as current', () => {
    let state = cityState(2)
    const owners = [...state.owners]
    owners[1] = 0
    owners[3] = 1
    state = { ...state, owners, stage: 'action', offersUsed: 0 }
    const offered = cityMaharajaModule.dispatch(state, 'p1', {
      type: 'trade', turn: state.turn, targetId: 'p2', givePlaces: [1], getPlaces: [3], giveMoney: 1000, getMoney: 2500,
    }, 100)
    expect(offered.status).toBe('accepted')
    state = offered.state
    expect(cityMaharajaModule.publicSnapshot(state).data.current).toBe(1)
    const before = state.money.reduce((sum, money) => sum + money, 0)
    state = cityMaharajaModule.dispatch(state, 'p2', { type: 'accept', turn: state.turn, offerId: state.trade!.id }, 101).state
    expect(state.owners[1]).toBe(1)
    expect(state.owners[3]).toBe(0)
    expect(state.money.reduce((sum, money) => sum + money, 0)).toBe(before)
    expect(state.current).toBe(0)

    state = cityMaharajaModule.dispatch({ ...state, stage: 'action' }, 'p1', {
      type: 'trade', turn: state.turn, targetId: 'p2', givePlaces: [3], getPlaces: [1], giveMoney: 0, getMoney: 0,
    }, 200).state
    const declined = cityMaharajaModule.advanceClock(state, state.deadline!).state
    expect(declined.stage).toBe('action')
    expect(declined.current).toBe(0)
  })

  it('rejects an answer from an older offer with the same turn number', () => {
    let state = cityState(2)
    const owners = [...state.owners]
    owners[1] = 0
    owners[3] = 1
    state = { ...state, owners, stage: 'action' }
    state = cityMaharajaModule.dispatch(state, 'p1', {
      type: 'trade', turn: state.turn, targetId: 'p2', givePlaces: [1], getPlaces: [3], giveMoney: 0, getMoney: 0,
    }, 1).state
    const oldOfferId = state.trade!.id
    state = cityMaharajaModule.dispatch(state, 'p2', { type: 'decline', turn: state.turn, offerId: oldOfferId }, 2).state
    state = cityMaharajaModule.dispatch(state, 'p1', {
      type: 'trade', turn: state.turn, targetId: 'p2', givePlaces: [1], getPlaces: [], giveMoney: 0, getMoney: 100,
    }, 3).state
    expect(state.trade!.id).not.toBe(oldOfferId)
    expect(cityMaharajaModule.dispatch(state, 'p2', { type: 'accept', turn: state.turn, offerId: oldOfferId }, 4).status).toBe('rejected')
    expect(state.owners[1]).toBe(0)
  })

  it('rejects a repeated stale turn and keeps seat-owned assets through recovery', () => {
    const original = cityState()
    const state = cityMaharajaModule.dispatch(original, original.players[original.current]!.id, { type: 'roll', turn: original.turn }, 1).state
    expect(cityMaharajaModule.dispatch(state, original.players[original.current]!.id, { type: 'roll', turn: original.turn }, 2).status).toBe('rejected')
    const owners = [...state.owners]
    owners[1] = state.current
    const rebound = cityMaharajaModule.rebindPlayer({ ...state, owners }, state.players[state.current]!.id, 'new-id')
    expect(rebound.players[state.current]!.id).toBe('new-id')
    expect(rebound.owners[1]).toBe(state.current)
  })

  it('finishes 1,000 automatic games at every supported player count', () => {
    for (let count = 2; count <= 6; count++) {
      for (let game = 0; game < 1000; game++) {
        const state = finishGame(count)
        expect(state.phase, `player count ${count}, game ${game}`).toBe('finished')
        expect(state.money.every((money) => money >= 0)).toBe(true)
        expect(state.players.map((_, seat) => wealthFor(state, seat)).every(Number.isFinite)).toBe(true)
      }
    }
  }, 120_000)
})
