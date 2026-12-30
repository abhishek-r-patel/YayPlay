import { describe, expect, it } from 'vitest'
import { battleshipsModule } from '../games/battleships/logic'
import { bluffCheatModule } from '../games/bluff-cheat/logic'
import { categoryCrunchModule } from '../games/category-crunch/logic'
import { dotsAndBoxesModule } from '../games/dots-and-boxes/logic'
import { memoryMatchModule } from '../games/memory-match/logic'
import { passThePoisonModule } from '../games/pass-the-poison/logic'
import { snapModule } from '../games/snap/logic'
import type { GamePlayer } from '../games/adapter'

const twoPlayers: GamePlayer[] = [
  { id: 'p1', name: 'Alice', color: '#0ea5e9', avatarId: 'a1', connected: true },
  { id: 'p2', name: 'Bob', color: '#f43f5e', avatarId: 'a2', connected: true },
]

const threePlayers: GamePlayer[] = [
  ...twoPlayers,
  { id: 'p3', name: 'Cara', color: '#22c55e', avatarId: 'a3', connected: true },
]

describe('batch-3 games', () => {
  it('category-crunch cancels duplicate answers, rejects gibberish, and auto-advances reveal', () => {
    let s = categoryCrunchModule.createState('cc1', threePlayers, { rounds: '3', roundSeconds: '25' }, 1000)
    const letter = s.prompts[0]!.letter
    expect(categoryCrunchModule.dispatch(s, 'p1', { type: 'submit', answer: letter.repeat(4) }, 1050).status).toBe('rejected')
    expect(categoryCrunchModule.dispatch(s, 'p1', { type: 'submit', answer: letter }, 1050).status).toBe('rejected')
    s = categoryCrunchModule.dispatch(s, 'p1', { type: 'submit', answer: `${letter}apple` }, 1100).state
    s = categoryCrunchModule.dispatch(s, 'p2', { type: 'submit', answer: `${letter}apple` }, 1200).state
    const out = categoryCrunchModule.dispatch(s, 'p3', { type: 'submit', answer: `${letter}berry` }, 1300)
    expect(out.status).toBe('accepted')
    expect(out.state.scores.p1).toBe(0)
    expect(out.state.scores.p2).toBe(0)
    expect(out.state.scores.p3).toBe(10)
    expect(out.state.stage).toBe('reveal')
    expect(out.state.turnDeadline).toBeGreaterThan(1300)
    const advanced = categoryCrunchModule.advanceClock(out.state, (out.state.turnDeadline ?? 0) + 1)
    expect(advanced.changed).toBe(true)
    expect(advanced.state.stage).toBe('answering')
    expect(advanced.state.round).toBe(2)
  })

  it('memory-match isolates private layouts and scores pairs', () => {
    const s = memoryMatchModule.createState('mm1', twoPlayers, { deck: 'animals', boardSize: '12', roundSeconds: '120' }, 0)
    const pub = memoryMatchModule.publicSnapshot(s)
    expect(pub.data.layout).toBeUndefined()
    const first = s.layout[0]!
    const matchIdx = s.layout.findIndex((c, i) => i > 0 && c.id === first.id)
    let next = memoryMatchModule.dispatch(s, 'p1', { type: 'flip', index: 0 }, 10).state
    next = memoryMatchModule.dispatch(next, 'p1', { type: 'flip', index: matchIdx }, 20).state
    expect(next.boards.p1?.pairsFound).toBe(1)
    expect(next.boards.p1?.score).toBeGreaterThan(0)
    expect(next.boards.p2?.pairsFound).toBe(0)
  })

  it('dots-and-boxes grants extra turn on box completion and handles timeout auto-draw', () => {
    let s = dotsAndBoxesModule.createState('dab1', twoPlayers, { gridSize: '3', turnSeconds: '30' }, 0)
    s = dotsAndBoxesModule.dispatch(s, 'p1', { type: 'edge', o: 'h', r: 0, c: 0 }, 1).state
    expect(s.current).toBe(1)
    s = dotsAndBoxesModule.dispatch(s, 'p2', { type: 'edge', o: 'h', r: 1, c: 0 }, 2).state
    expect(s.current).toBe(0)
    s = dotsAndBoxesModule.dispatch(s, 'p1', { type: 'edge', o: 'v', r: 0, c: 0 }, 3).state
    expect(s.current).toBe(1)
    // Closing the box grants p2 an extra turn
    const close = dotsAndBoxesModule.dispatch(s, 'p2', { type: 'edge', o: 'v', r: 0, c: 1 }, 4)
    expect(close.status).toBe('accepted')
    expect(close.state.scores.p2).toBe(1)
    expect(close.state.current).toBe(1)
    // Turn timeout auto-draws a random remaining edge
    const timed = dotsAndBoxesModule.advanceClock(close.state, 40_000)
    expect(timed.changed).toBe(true)
    expect(timed.state.version).toBeGreaterThan(close.state.version)
  })

  it('snap awards pile on rank match and applies no false-snap penalty', () => {
    const base = snapModule.createState('sn1', twoPlayers, { dealSpeed: 'fast' }, 0)
    const falseSnap = snapModule.dispatch(base, 'p1', { type: 'snap' }, 50)
    expect(falseSnap.status).toBe('rejected')
    expect(falseSnap.state.scores.p1).toBe(0)

    const matchingState = {
      ...base,
      pile: [
        { rank: '7', suit: '♠' as const, color: 'black' as const },
        { rank: '7', suit: '♥' as const, color: 'red' as const },
      ],
      snapWindowOpen: true,
      snapDeadline: 2200,
    }
    const hit = snapModule.dispatch(matchingState, 'p2', { type: 'snap' }, 100)
    expect(hit.status).toBe('accepted')
    expect(hit.state.scores.p2).toBe(2)
    expect(hit.state.pile).toHaveLength(0)

    const rebound = snapModule.rebindPlayer(hit.state, 'p2', 'p2-rebound')
    expect(rebound.version).toBe(hit.state.version + 1)
    expect(rebound.scores['p2-rebound']).toBe(2)
  })

  it('pass-the-poison hides poisonedChoice from publicSnapshot and resolves swap/accept accurately', () => {
    const s = passThePoisonModule.createState('pp1', twoPlayers, {}, 0)
    // Reject invalid targetId
    const badTarget = passThePoisonModule.dispatch(s, 'p1', { type: 'set-cup', choice: 'pass', targetId: 'unknown-id' }, 5)
    expect(badTarget.status).toBe('rejected')

    // Case 1: holder passes poison, target swaps -> holder drinks own poison
    const passed = passThePoisonModule.dispatch(s, 'p1', { type: 'set-cup', choice: 'pass', targetId: 'p2' }, 10)
    expect(passed.status).toBe('accepted')
    const pub = passThePoisonModule.publicSnapshot(passed.state)
    expect(pub.data.poisonedChoice).toBeUndefined()
    const swapOnPass = passThePoisonModule.dispatch(passed.state, 'p2', { type: 'respond', decision: 'swap' }, 20)
    expect(swapOnPass.status).toBe('accepted')
    expect(swapOnPass.state.lives.p1).toBe(2)
    expect(swapOnPass.state.lives.p2).toBe(3)

    // Case 2: holder keeps poison (bluff), target swaps -> target gets poisoned
    const kept = passThePoisonModule.dispatch(s, 'p1', { type: 'set-cup', choice: 'keep', targetId: 'p2' }, 30)
    const swapOnKeep = passThePoisonModule.dispatch(kept.state, 'p2', { type: 'respond', decision: 'swap' }, 40)
    expect(swapOnKeep.status).toBe('accepted')
    expect(swapOnKeep.state.lives.p1).toBe(3)
    expect(swapOnKeep.state.lives.p2).toBe(2)

    // Case 3: holder keeps poison, target accepts -> holder drinks own poison
    const acceptOnKeep = passThePoisonModule.dispatch(kept.state, 'p2', { type: 'respond', decision: 'accept' }, 50)
    expect(acceptOnKeep.state.lives.p1).toBe(2)
    expect(acceptOnKeep.state.lives.p2).toBe(3)
  })

  it('battleships keeps ship locations private and grants bonus shot on hit', () => {
    const s = battleshipsModule.createState('bs1', twoPlayers, { fleetPreset: 'fast', turnSeconds: '30' }, 0)
    const pub = battleshipsModule.publicSnapshot(s)
    expect((pub.data.publicFleets as Record<string, Record<string, unknown>>).p2?.ships).toBeUndefined()
    const shipCell = s.fleets.p2!.ships[0]!
    const [r, c] = shipCell.split(',').map(Number)
    const shot = battleshipsModule.dispatch(s, 'p1', { type: 'fire', targetId: 'p2', r, c }, 10)
    expect(shot.status).toBe('accepted')
    expect(shot.state.current).toBe(0) // bonus shot!
    expect(shot.state.fleets.p2!.hits).toContain(shipCell)
  })

  it('bluff-cheat hides pile card ranks and catches bluffs', () => {
    const s = bluffCheatModule.createState('bc1', twoPlayers, {}, 0)
    const hand = s.hands.p1!
    const nonAce = hand.find((c) => c.rank !== 'A')!
    const play = bluffCheatModule.dispatch(s, 'p1', { type: 'play', cardIds: [nonAce.id] }, 100)
    expect(play.status).toBe('accepted')
    const pub = bluffCheatModule.publicSnapshot(play.state)
    expect((pub.data.lastPlay as Record<string, unknown>)?.cards).toBeUndefined()
    const call = bluffCheatModule.dispatch(play.state, 'p2', { type: 'bluff' }, 200)
    expect(call.status).toBe('accepted')
    // p1 lied and took the card back
    expect(call.state.hands.p1!.length).toBe(hand.length)
  })
})
