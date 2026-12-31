import { describe, expect, it } from 'vitest'
import { findGameAdapter } from '../games/adapters'
import { findGame } from '../games/registry'
import { fourInARowModule } from '../games/four-in-a-row/logic'
import { ludoBlitzModule } from '../games/ludo-blitz/logic'
import { handTotal, isNaturalBlackjack, make21Module } from '../games/make-21/logic'
import { noughtsModule, ROUND_PAUSE_MS } from '../games/noughts-and-crosses/logic'
import { isLocalPlayersTurn } from '../games/adapterViews'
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
    // Skip finished player Alice (p1) when Cara (p3) is playing -> next is Bob (p2)
    expect(turnNeighbors(players3, 2, 1, [p1.id])).toEqual({ prev: p2, current: p3, next: p2 })
  })

  it('detects active turn for holderId games (Bomb Pass / Hot Potato Meteor)', () => {
    const holderState = {
      gameKey: 'bomb-pass',
      gameId: 'bp-1',
      version: 1,
      phase: 'playing' as const,
      players: players3,
      winnerId: null,
      walkover: false,
      turnDeadline: null,
      data: { aliveIds: [p1.id, p2.id], holderId: p2.id },
    }
    expect(isLocalPlayersTurn(holderState, p2.id)).toBe(true)
    expect(isLocalPlayersTurn(holderState, p1.id)).toBe(false)
    expect(isLocalPlayersTurn(holderState, p3.id)).toBe(false)
    // Dead player never shows active banner even if holderId matched
    expect(isLocalPlayersTurn({ ...holderState, data: { aliveIds: [p1.id], holderId: p2.id } }, p2.id)).toBe(false)
    // Pass the Poison uses current (target) during choose-accept, not holderId
    const poisonState = {
      ...holderState,
      gameKey: 'pass-the-poison',
      data: { stage: 'choose-accept', holderId: p1.id, current: 1, aliveIds: [p1.id, p2.id] },
    }
    expect(isLocalPlayersTurn(poisonState, p2.id)).toBe(true)
    expect(isLocalPlayersTurn(poisonState, p1.id)).toBe(false)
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
    expect(s.roundPauseUntil).toBeNull()
  })

  it('pauses between Best of 3 rounds, blocks moves during pause, and advances via advanceClock', () => {
    let s = noughtsModule.createState('g1-bo3', players2, { bestOf: '3', turnSeconds: 'off' }, 0)
    // Win round 1 for p1 (0, 1, 2)
    s = noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 0 }, 1).state
    s = noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 3 }, 2).state
    s = noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 1 }, 3).state
    s = noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 4 }, 4).state
    s = noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 2 }, 1000).state

    expect(s.phase).toBe('playing')
    expect(s.round).toBe(1)
    expect(s.winningLine).toEqual([0, 1, 2])
    expect(s.roundPauseUntil).toBe(1000 + ROUND_PAUSE_MS)
    expect(isLocalPlayersTurn(noughtsModule.publicSnapshot(s), p1.id)).toBe(false)
    expect(isLocalPlayersTurn(noughtsModule.publicSnapshot(s), p2.id)).toBe(false)
    expect(noughtsModule.dispatch(s, p2.id, { type: 'claim', cell: 5 }, 2000).status).toBe('rejected')
    // Even after roundPauseUntil elapses, reject until advanceClock clears the board (prevents double-counting)
    expect(noughtsModule.dispatch(s, p1.id, { type: 'claim', cell: 5 }, 1000 + ROUND_PAUSE_MS + 500).status).toBe('rejected')
    expect(noughtsModule.advanceClock(s, 1000 + ROUND_PAUSE_MS - 1).changed).toBe(false)

    // After pause elapses, round 2 starts with cleared board and O going first
    const advanced = noughtsModule.advanceClock(s, 1000 + ROUND_PAUSE_MS)
    expect(advanced.changed).toBe(true)
    expect(advanced.state.round).toBe(2)
    expect(advanced.state.board.every((c) => c === null)).toBe(true)
    expect(advanced.state.winningLine).toBeNull()
    expect(advanced.state.roundPauseUntil).toBeNull()
    expect(advanced.state.current).toBe(1)
    expect(isLocalPlayersTurn(noughtsModule.publicSnapshot(advanced.state), p2.id)).toBe(true)
  })

  it('pauses after a draw in Best of 3 before advancing', () => {
    let s = noughtsModule.createState('g1-draw', players2, { bestOf: '3', turnSeconds: 'off' }, 0)
    // X O X / X X O / O X O -> draw
    const moves: Array<[string, number]> = [
      [p1.id, 0], [p2.id, 1], [p1.id, 2],
      [p2.id, 5], [p1.id, 3], [p2.id, 6],
      [p1.id, 4], [p2.id, 8], [p1.id, 7],
    ]
    moves.forEach(([id, cell], i) => {
      s = noughtsModule.dispatch(s, id, { type: 'claim', cell }, i + 1).state
    })
    expect(s.phase).toBe('playing')
    expect(s.lastRoundWinnerId).toBe('draw')
    expect(s.roundPauseUntil).toBe(9 + ROUND_PAUSE_MS)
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

    // Exact 100 wins in 2-player match
    s = { ...s, current: 0, positions: { ...s.positions, [p1.id]: 98 } }
    s = snakesModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 2 }, 3).state
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBe(p1.id)
    expect(s.finishedOrder).toEqual([p1.id])
  })

  it('continues 3+ player match until one player remains and skips finished players', () => {
    let s = snakesModule.createState('g3-multi', players3, { boardPreset: 'classic', turnSeconds: '30' }, 0)
    // p1 reaches 100 -> finishes 1st, game continues, turn moves to p2
    s = { ...s, current: 0, positions: { ...s.positions, [p1.id]: 98, [p2.id]: 96, [p3.id]: 40 } }
    s = snakesModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 2 }, 10).state
    expect(s.phase).toBe('playing')
    expect(s.finishedOrder).toEqual([p1.id])
    expect(s.current).toBe(1)
    expect(isLocalPlayersTurn(snakesModule.publicSnapshot(s), p1.id)).toBe(false)
    expect(snakesModule.dispatch(s, p1.id, { type: 'roll', _testRoll: 1 }, 11).status).toBe('rejected')

    // Turn skip via advanceClock from p3 skips finished p1 and lands on p2
    s = { ...s, current: 2, turnDeadline: 20 }
    const skipped = snakesModule.advanceClock(s, 25)
    expect(skipped.changed).toBe(true)
    expect(skipped.state.current).toBe(1)
    s = skipped.state

    // p2 reaches 100 -> only p3 left -> game ends, p1 is winner, placements are p1, p2, p3
    s = snakesModule.dispatch(s, p2.id, { type: 'roll', _testRoll: 4 }, 30).state
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBe(p1.id)
    expect(s.finishedOrder).toEqual([p1.id, p2.id])
    expect(snakesModule.getPlacements(s).map((p) => p.playerId)).toEqual([p1.id, p2.id, p3.id])
  })

  it('rebinds player id inside finishedOrder on seat recovery', () => {
    const newId = '00000000-0000-0000-0000-000000000099'
    let s = snakesModule.createState('g3-rebind', players3, { boardPreset: 'classic', turnSeconds: 'off' }, 0)
    s = { ...s, finishedOrder: [p1.id] }
    s = snakesModule.rebindPlayer!(s, p1.id, newId)
    expect(s.finishedOrder).toEqual([newId])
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
