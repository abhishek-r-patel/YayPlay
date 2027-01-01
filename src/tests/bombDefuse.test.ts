import { describe, expect, it } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import { bombDefuseModule as game, formatTimer, manualPagesFor, type DefuseState } from '../games/bomb-defuse/logic'
import {
  MODULE_KINDS, SYMBOL_COLUMNS, makePuzzle,
  solveButton, solveCode, solveSymbols, solveWires,
} from '../games/bomb-defuse/puzzles'

const players = (count: number): GamePlayer[] => Array.from({ length: count }, (_, i) => ({
  id: `p${i + 1}`, name: `P${i + 1}`, color: '#000000', avatarId: '08-star', connected: true,
}))

const create = (count = 3, settings: Record<string, string> = {}) =>
  game.createState('g1', players(count), settings, 0)

const live = (state: DefuseState) => game.advanceClock(state, state.deadline!).state

function send(state: DefuseState, action: Record<string, unknown>, now: number, actor = state.players[state.defuser]!.id) {
  return game.dispatch(state, actor, { bomb: state.bombIndex, ...action }, now)
}

/** Defuses the current bomb using only what the manual says. */
function defuse(state: DefuseState, now: number): DefuseState {
  let next = state
  for (const { puzzle } of state.modules) {
    let at = now
    let actions: Record<string, unknown>[]
    if (puzzle.kind === 'wires') actions = [{ type: 'cut', wire: solveWires(puzzle.wires) }]
    else if (puzzle.kind === 'symbols') actions = solveSymbols(puzzle.symbols).map((symbol) => ({ type: 'symbol', symbol }))
    else if (puzzle.kind === 'code') actions = [{ type: 'code', code: solveCode(puzzle.batteries, puzzle.lamp, puzzle.serial) }]
    else {
      const digit = solveButton(puzzle.colour, puzzle.label)
      if (digit === null) actions = [{ type: 'button', mode: 'tap' }]
      else {
        // Wait until the timer shows the digit.
        let seconds = Math.ceil((next.deadline! - now) / 1000)
        while (!formatTimer(seconds).includes(String(digit))) seconds -= 1
        at = next.deadline! - seconds * 1000
        actions = [{ type: 'button', mode: 'hold', seconds }]
      }
    }
    for (const action of actions) {
      const outcome = send(next, action, at)
      expect(outcome.status).toBe('accepted')
      expect(outcome.state.mistakes).toBe(outcome.state.bombIndex === next.bombIndex ? next.mistakes : 0)
      next = outcome.state
    }
  }
  return next
}

describe('Bomb Defuse manual', () => {
  it('applies the wire rules in order', () => {
    expect(solveWires(['blue', 'blue', 'white'])).toBe(1)
    expect(solveWires(['red', 'blue', 'blue', 'black'])).toBe(2)
    expect(solveWires(['red', 'black', 'yellow'])).toBe(0)
    expect(solveWires(['red', 'black', 'black', 'black'])).toBe(2)
    expect(solveWires(['red', 'black', 'black'])).toBe(2)
  })

  it('applies the button and code rules', () => {
    expect(solveButton('red', 'HOLD')).toBeNull()
    expect(solveButton('blue', 'STOP')).toBe(4)
    expect(solveButton('red', 'STOP')).toBe(1)
    expect(solveButton('yellow', 'GO')).toBe(5)
    expect(solveButton('white', 'PRESS')).toBeNull()
    expect(solveCode(3, 'green', '78')).toBe('325')
  })

  it('always deals symbols that belong to exactly one column', () => {
    for (let i = 0; i < 300; i++) {
      const puzzle = makePuzzle('symbols')
      if (puzzle.kind !== 'symbols') throw new Error('wrong kind')
      expect(new Set(puzzle.symbols).size).toBe(4)
      expect(SYMBOL_COLUMNS.filter((column) => puzzle.symbols.every((s) => column.includes(s)))).toHaveLength(1)
    }
  })

  it('can solve every generated bomb', () => {
    for (let i = 0; i < 200; i++) {
      const state = live(create(2, { difficulty: 'hard' }))
      expect(defuse(state, state.deadline! - 100_000).results).toEqual([true])
    }
  })
})

describe('Bomb Defuse match', () => {
  it('scores time left, rotates the defuser and wins on more than half', () => {
    // A fixed puzzle keeps the finishing time, and so the score, predictable.
    const fixed = (state: DefuseState): DefuseState => ({
      ...live(state),
      modules: [{ puzzle: { kind: 'code', batteries: 1, lamp: 'red', serial: '00' }, solved: false, cut: [], pressed: [] }],
    })
    let state = fixed(create(3))
    state = defuse(state, state.deadline! - 50_000)
    expect(state).toMatchObject({ stage: 'ready', bombIndex: 1, defuser: 1, score: 150 })

    state = live(state)
    state = game.advanceClock(state, state.deadline!).state
    expect(state.results).toEqual([true, false])

    state = fixed(state)
    state = defuse(state, state.deadline! - 1000)
    expect(state.phase).toBe('finished')
    expect(game.teamWon!(state)).toBe(true)
    expect(game.getPlacements(state).map((p) => [p.placement, p.points])).toEqual([[1, 251], [1, 251], [1, 251]])
  })

  it('explodes on the third mistake', () => {
    let state = live(create(2, { difficulty: 'hard' }))
    for (let i = 0; i < 3; i++) state = send(state, { type: 'button', mode: 'hold', seconds: 0 }, 9000).state
    expect(state.results).toEqual([false])
    expect(state.stage).toBe('ready')
  })

  it('refuses the manual holder and actions for an earlier bomb', () => {
    const state = live(create(2, { difficulty: 'hard' }))
    expect(send(state, { type: 'code', code: '000' }, 9000, 'p2').status).toBe('rejected')
    expect(send(state, { type: 'code', code: '000', bomb: 1 }, 9000).status).toBe('rejected')
  })

  it('keeps puzzle details off the shared screen and away from manual holders', () => {
    const state = live(create(3))
    const shared = game.publicSnapshot(state).data.modules as Record<string, unknown>[]
    expect(shared.map((entry) => Object.keys(entry).sort())).toEqual(Array(3).fill(['kind', 'solved']))
    expect(game.privateSnapshot(state, 'p2')!.data.modules).toEqual([])
    expect(game.privateSnapshot(state, 'p1')!.data.modules).toHaveLength(3)
    expect(game.privateSnapshot(create(3), 'p1')!.data.modules).toEqual([])
  })

  it('splits the manual and reshares pages when a holder drops', () => {
    const state = create(3)
    expect([...manualPagesFor(state, 'p2'), ...manualPagesFor(state, 'p3')].sort()).toEqual([...MODULE_KINDS].sort())
    expect(manualPagesFor(state, 'p1')).toEqual([])
    expect(manualPagesFor(game.setConnection(state, 'p3', false, 0), 'p2')).toEqual([...MODULE_KINDS])
    expect(manualPagesFor(create(8), 'p8')).toHaveLength(1)
  })

  it('hands the bomb on after the defuser is away for 30 seconds', () => {
    const away = game.setConnection(live(create(3)), 'p1', false, 10_000)
    expect(game.advanceClock(away, 39_999).state.defuser).toBe(0)
    expect(game.advanceClock(away, 40_000).state.defuser).toBe(1)
    const back = game.setConnection(away, 'p1', true, 20_000)
    expect(game.advanceClock(back, 40_000).state.defuser).toBe(0)
  })
})
