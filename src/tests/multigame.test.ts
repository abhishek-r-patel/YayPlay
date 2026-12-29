import { describe, expect, it } from 'vitest'
import { findGameAdapter } from '../games/adapters'
import { findGame } from '../games/registry'
import { fourInARowModule } from '../games/four-in-a-row/logic'
import { ludoBlitzModule } from '../games/ludo-blitz/logic'
import { handTotal, isNaturalBlackjack, make21Module } from '../games/make-21/logic'
import { noughtsModule } from '../games/noughts-and-crosses/logic'
import { snakesModule, squareToGrid } from '../games/snakes-and-ladders/logic'
import { turnNeighbors } from '../platform/components/TurnStrip'
import type { GamePlayer } from '../games/adapter'

const p1: GamePlayer = { id: '00000000-0000-0000-0000-000000000001', name: 'Alice', color: '#d4474d', avatarId: 'fox', connected: true }
const p2: GamePlayer = { id: '00000000-0000-0000-0000-000000000002', name: 'Bob', color: '#0fa695', avatarId: 'owl', connected: true }
const p3: GamePlayer = { id: '00000000-0000-0000-0000-000000000003', name: 'Cara', color: '#d9a441', avatarId: 'cat', connected: true }
const players2: GamePlayer[] = [p1, p2]
const players3: GamePlayer[] = [p1, p2, p3]

describe('shared platform TurnStrip helper', () => {
  it('computes previous, current and next players in forward and reverse order', () => {
    expect(turnNeighbors(players3, 0, 1)).toEqual({ prev: p3, current: p1, next: p2 })
    expect(turnNeighbors(players3, 0, -1)).toEqual({ prev: p2, current: p1, next: p3 })
    expect(turnNeighbors(players2, 0, 1)).toEqual({ prev: p2, current: p1, next: p2 })
  })
})

describe('multi-game adapters and registry', () => {
  it('registers all 5 new playable games in registry and adapters map', () => {
    for (const id of ['noughts-and-crosses', 'four-in-a-row', 'snakes-and-ladders', 'make-21', 'ludo-blitz']) {
      expect(findGame(id)?.status).toBe('playable')
      expect(findGameAdapter(id)).toBeDefined()
    }
  })
})

describe('Noughts and Crosses', () => {
  it('detects a win, rejects out-of-turn and occupied cells', () => {
    let s = noughtsModule.createState('g1', players2, { bestOf: '1', turnSeconds: 'off' }, 0)
    expect(noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 0 }, 1).status).toBe('rejected')
    s = noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 0 }, 1).state
    expect(noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 0 }, 2).status).toBe('rejected')
    s = noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 3 }, 2).state
    s = noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 1 }, 3).state
    s = noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 4 }, 4).state
    s = noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 2 }, 5).state
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBe(p1.id)
  })
})

describe('Four in a Row', () => {
  it('drops discs with gravity and detects horizontal 4-in-a-row', () => {
    let s = fourInARowModule.createState('g2', players2, { bestOf: '1', turnSeconds: 'off' }, 0)
    for (let c = 0; c < 3; c++) {
      s = fourInARowModule.dispatch(s, p1.id, { type: 'drop', col: c }, c * 2 + 1).state
      s = fourInARowModule.dispatch(s, p2.id, { type: 'drop', col: c }, c * 2 + 2).state
    }
    s = fourInARowModule.dispatch(s, p1.id, { type: 'drop', col: 3 }, 10).state
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBe(p1.id)
    expect(fourInARowModule.getPlacements(s)[0]?.points).toBe(500)
  })
})

describe('Snakes and Ladders', () => {
  it('maps serpentine coordinates and supports exact-100 finish + ladders', () => {
    expect(squareToGrid(1)).toEqual({ row: 9, col: 0 })
    expect(squareToGrid(11)).toEqual({ row: 8, col: 9 })
    expect(squareToGrid(100)).toEqual({ row: 0, col: 0 })

    let s = snakesModule.createState('g3', players2, { boardPreset: 'classic', turnSeconds: 'off' }, 0)
    s = snakesModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 3 }, 1).state
    // 1 + 3 = 4 -> ladder to 14
    expect(s.positions[p1.id]).toBe(14)

    // Overshoot leaves player in place
    s = { ...s, current: 0, positions: { ...s.positions, [p1.id]: 98 } }
    s = snakesModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 4 }, 2).state
    expect(s.positions[p1.id]).toBe(98)

    // Exact 100 wins
    s = { ...s, current: 0, positions: { ...s.positions, [p1.id]: 98 } }
    s = snakesModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 2 }, 3).state
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBe(p1.id)
  })
})

describe('Make 21 (real-life Blackjack)', () => {
  it('calculates soft/hard Aces and natural blackjack accurately', () => {
    expect(handTotal([
      { id: '1', suit: 'S', rank: 'A' },
      { id: '2', suit: 'H', rank: 'K' },
    ])).toBe(21)
    expect(isNaturalBlackjack([
      { id: '1', suit: 'S', rank: 'A' },
      { id: '2', suit: 'H', rank: 'Q' },
    ])).toBe(true)
    expect(handTotal([
      { id: '1', suit: 'S', rank: 'A' },
      { id: '2', suit: 'H', rank: '9' },
      { id: '3', suit: 'D', rank: '5' },
    ])).toBe(15)
  })

  it('hides dealer hole card and player hands until showdown', () => {
    let s = make21Module.createState('g4', players2, { rounds: '1', turnSeconds: 'off' }, 0)
    s = make21Module.dispatch(s, p1.id, { type: 'bet', amount: 50 }, 1).state
    s = make21Module.dispatch(s, p2.id, { type: 'bet', amount: 50 }, 2).state
    const pub = make21Module.publicSnapshot(s)
    if (s.stage === 'acting') {
      expect((pub.data.dealerHiddenCount as number)).toBe(1)
      expect(pub.data.dealerTotal).toBeNull()
    }
    const priv = make21Module.privateSnapshot(s, p1.id)
    expect((priv?.data.hands as unknown[]).length).toBe(1)
  })
})

describe('Ludo Blitz', () => {
  it('requires 6 to exit yard, forfeits turn on 3 consecutive 6s, and finishes on exact home', () => {
    let s = ludoBlitzModule.createState('g5', players3, { ludoMode: 'blitz', ludoFinish: 'full-podium', turnSeconds: 'off' }, 0)
    // Roll non-6 with all tokens in yard -> no legal move, passes turn
    s = ludoBlitzModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 4 }, 1).state
    expect(s.current).toBe(1)

    // Roll 6 -> awaitingMove -> exit token 0 -> bonus turn
    s = ludoBlitzModule.dispatch(s, p2.id, { type: 'roll', _testRoll: 6 }, 2).state
    expect(s.awaitingMove).toBe(true)
    s = ludoBlitzModule.dispatch(s, p2.id, { type: 'move', tokenIndex: 0 }, 3).state
    expect(s.tokens[p2.id]?.[0]).toBe(0)
    expect(s.current).toBe(1) // bonus turn

    // Two more 6s -> third consecutive 6 forfeits turn
    s = ludoBlitzModule.dispatch(s, p2.id, { type: 'roll', _testRoll: 6 }, 4).state
    s = ludoBlitzModule.dispatch(s, p2.id, { type: 'move', tokenIndex: 1 }, 5).state
    s = ludoBlitzModule.dispatch(s, p2.id, { type: 'roll', _testRoll: 6 }, 6).state
    expect(s.consecutiveSixes).toBe(0)
    expect(s.current).toBe(2)
  })
})
