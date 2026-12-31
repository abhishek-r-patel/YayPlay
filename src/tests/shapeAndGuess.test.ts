import { describe, expect, it } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import { shapeAndGuessModule as game, type ShapeState } from '../games/shape-and-guess/logic'
import { MAX_SHAPES, packShapes, place, unpackShapes, type Shape } from '../games/shape-and-guess/shapes'

const players: GamePlayer[] = Array.from({ length: 3 }, (_, i) => ({
  id: `p${i}`, name: `Player ${i}`, color: '#e11d48', avatarId: '01-cat', connected: true,
}))

const shape = (i: number, extra: Partial<Shape> = {}): Shape =>
  ({ kind: 0, x: i % 8, y: Math.floor(i / 64), z: Math.floor(i / 8) % 8, size: 1, color: 0, ...extra })

const building = (): ShapeState => {
  const choosing = game.createState('shape-1', players, {}, 0)
  return game.dispatch({ ...choosing, choices: ['house', 'b', 'c'] }, 'p0', { type: 'choose', turn: 0, index: 0 }, 0).state
}

describe('shape and guess', () => {
  it('keeps one shape per cell and stops at the limit', () => {
    let shapes = place(place([], shape(0)), shape(0, { kind: 3 }))
    expect(shapes).toEqual([shape(0, { kind: 3 })])
    for (let i = 1; i < 60; i++) shapes = place(shapes, shape(i))
    expect(shapes).toHaveLength(MAX_SHAPES)
    expect(unpackShapes(packShapes(shapes))).toEqual(shapes)
  })

  it('rejects sculptures with bad values, shared cells or too many shapes', () => {
    expect(unpackShapes('!!')).toBeNull()
    expect(unpackShapes(btoa('abc'))).toBeNull()
    expect(unpackShapes(packShapes([shape(0, { kind: 7 })]))).toBeNull()
    expect(unpackShapes(packShapes([shape(0, { y: 8 })]))).toBeNull()
    expect(unpackShapes(packShapes([shape(0), shape(0)]))).toBeNull()
    expect(unpackShapes(packShapes(Array.from({ length: MAX_SHAPES + 1 }, (_, i) => shape(i))))).toBeNull()
  })

  it('lets only the artist replace the sculpture, as a stream action', () => {
    const state = building()
    expect(state.deadline).toBe(100_000)
    const action = { type: 'build', turn: 0, scene: packShapes([shape(9)]) }
    expect(game.isStreamAction!(action)).toBe(true)
    expect(game.dispatch(state, 'p1', action, 10).status).toBe('rejected')
    expect(game.dispatch(state, 'p0', { ...action, scene: 'bad' }, 10).status).toBe('rejected')
    const built = game.dispatch(state, 'p0', action, 10).state
    expect(game.publicSnapshot(built).data.art).toBe(action.scene)
    expect(game.publicSnapshot(built).data.mask).toBe('_____')
    const guessed = game.dispatch(built, 'p1', { type: 'guess', turn: 0, text: 'house' }, 50_000).state
    expect(guessed.scores).toEqual([0, 50, 0])
  })
})
