import { describe, expect, it } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import { applyOps, decodePoints, encodePoints, inkUsed, MAX_INK, unpackStrokes, type DrawOp, type PackedStroke } from '../games/doodle-dash/drawing'
import { ARTIST_AWAY_MS, CHOOSE_MS, oneLetterOff, REVEAL_MS } from '../games/guessing/logic'
import { KID_WORDS, OTHER_WORDS } from '../games/guessing/words'
import { doodleDashModule as game, type DoodleState } from '../games/doodle-dash/logic'

const players = (count: number, name = 'Player'): GamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({
    id: crypto.randomUUID(), name: `${name} ${i}`, color: '#e11d48', avatarId: '01-cat', connected: true,
  }))

const start = (count = 3, settings = {}, name?: string) => game.createState('doodle-1', players(count, name), settings, 0)

const act = (state: DoodleState, actor: number, action: Record<string, unknown>, now = 1000) =>
  game.dispatch(state, state.players[actor]!.id, { turn: state.turn, ...action }, now)

/** Turn 0 with a known word, 80 s to draw from time 0. */
const drawing = (word = 'ice cream', count = 3, settings = {}): DoodleState =>
  act({ ...start(count, settings), choices: [word, 'b', 'c'] }, 0, { type: 'choose', index: 0 }, 0).state

const line = (points: number[], id = 1): DrawOp => ({ op: 'line', id, color: 0, width: 1, points: encodePoints(points) })

describe('doodle dash drawing', () => {
  it('has 300 different words', () => {
    const words = [...KID_WORDS, ...OTHER_WORDS]
    expect(words).toHaveLength(300)
    expect(new Set(words).size).toBe(300)
  })

  it('appends to a stroke, undoes, clears and ignores bad input', () => {
    let strokes = applyOps([], [line([1, 2]), line([3, 4]), line([5, 6], 2)])
    expect(strokes.map((s) => s.points)).toEqual([[1, 2, 3, 4], [5, 6]])
    strokes = applyOps(strokes, [{ op: 'undo' }])
    expect(strokes).toHaveLength(1)
    expect(applyOps(strokes, [{ op: 'clear' }])).toEqual([])
    expect(applyOps([], [null, { op: 'line', id: 1, color: 9, width: 0, points: 'AAA=' }, line([0, 250])])).toEqual([])
    expect(decodePoints('!!')).toBeNull()
  })

  it('keeps the largest possible update inside one realtime message', () => {
    let state: DoodleState = start(8, {}, 'A very long player name!')
    state = act({ ...state, choices: ['roller coaster', 'b', 'c'] }, 0, { type: 'choose', index: 0 }, 0).state
    // Many short strokes cost the most characters per point of ink.
    const ops = Array.from({ length: 100 }, (_, i) => line([200, 100], i))
    for (let batch = 0; batch < 4; batch++) state = act(state, 0, { type: 'draw', ops }).state
    for (let i = 0; i < 6; i++) state = act(state, 1, { type: 'guess', text: 'w'.repeat(40) }).state
    expect(inkUsed(state.art)).toBeLessThanOrEqual(MAX_INK)
    const message = {
      v: 1, roomId: crypto.randomUUID(), event: 'game:public_state', state: game.publicSnapshot(state),
    }
    expect(new TextEncoder().encode(JSON.stringify(message)).length).toBeLessThan(8192)

    const long = act(drawing(), 0, { type: 'draw', ops: [line(Array.from({ length: 3200 }, () => 9))] }).state
    expect(inkUsed(long.art)).toBe(MAX_INK)
    const packed = game.publicSnapshot(long).data.art as PackedStroke[]
    expect(unpackStrokes(packed)[0]!.points).toEqual(long.art[0]!.points)
  })
})

describe('doodle dash rules', () => {
  it('offers the artist three words and hides them and the word from everyone else', () => {
    const choosing = start()
    expect(choosing.choices).toHaveLength(3)
    expect(game.privateSnapshot(choosing, choosing.players[1]!.id)!.data.choices).toEqual([])
    expect(JSON.stringify(game.publicSnapshot(choosing))).not.toContain(`"${choosing.choices[0]}"`)

    const state = drawing()
    expect(game.privateSnapshot(state, state.players[0]!.id)!.data.word).toBe('ice cream')
    expect(game.privateSnapshot(state, state.players[1]!.id)!.data.word).toBe('')
    expect(game.publicSnapshot(state).data.mask).toBe('___ _____')
    expect(act(state, 1, { type: 'draw', ops: [] }).status).toBe('rejected')
    expect(act(state, 0, { type: 'guess', text: 'ice cream' }).status).toBe('rejected')
    expect(act(state, 1, { type: 'guess', text: 'ice cream', turn: 5 }).status).toBe('rejected')
  })

  it('picks a word after 10 seconds and shows one letter at half time', () => {
    let state = game.advanceClock(start(), CHOOSE_MS).state
    expect(state.stage).toBe('make')
    state = game.advanceClock(state, state.deadline! - state.turnMs / 2).state
    expect(state.hint).not.toBeNull()
    const mask = game.publicSnapshot(state).data.mask as string
    expect(mask[state.hint!]).toBe(state.word[state.hint!])
  })

  it('scores by time left, gives the artist the average and moves on', () => {
    let state = act(drawing(), 1, { type: 'guess', text: 'Ice-Cream!' }, 20_000).state
    expect(state.scores).toEqual([0, 75, 0])
    expect(act(state, 1, { type: 'guess', text: 'ice cream' }).status).toBe('rejected')
    state = game.advanceClock(state, 80_000).state
    expect(state.stage).toBe('reveal')
    // 75 from one guesser, 0 from the other.
    expect(state.scores).toEqual([38, 75, 0])
    state = game.advanceClock(state, 80_000 + REVEAL_MS).state
    expect(state).toMatchObject({ stage: 'choose', turn: 1, art: [] })
  })

  it('ends the turn once everyone has guessed, with a 20 point minimum', () => {
    let state = act(drawing(), 1, { type: 'guess', text: 'icecream' }, 79_000).state
    state = act(state, 2, { type: 'guess', text: 'icecream' }, 79_500).state
    expect(state.stage).toBe('reveal')
    expect(state.scores).toEqual([20, 20, 20])
  })

  it('keeps near misses and spoilers off the TV and tells only the guesser', () => {
    expect([oneLetterOff('cat', 'cats'), oneLetterOff('cot', 'cat'), oneLetterOff('at', 'cat'), oneLetterOff('act', 'cat'), oneLetterOff('cat', 'cat')])
      .toEqual([true, true, true, false, false])
    let state = act(drawing('cat'), 1, { type: 'guess', text: 'cot' }).state
    state = act(state, 2, { type: 'guess', text: 'a big cat maybe' }).state
    state = act(state, 2, { type: 'guess', text: 'dog' }).state
    expect(game.publicSnapshot(state).data.wrong).toEqual([{ name: 'Player 2', text: 'dog' }])
    expect(game.privateSnapshot(state, state.players[1]!.id)!.data.close).toBe(true)
    expect(game.privateSnapshot(state, state.players[2]!.id)!.data.close).toBe(false)

    const kids = act(drawing('cat', 3, { kidsMode: true }), 1, { type: 'guess', text: 'dog' }).state
    expect(game.publicSnapshot(kids).data.wrong).toEqual([])
  })

  it('reveals after the artist has been away 15 seconds, and skips absent artists', () => {
    let state = act(drawing(), 1, { type: 'guess', text: 'ice cream' }, 8000).state
    state = game.setConnection(state, state.players[0]!.id, false, 10_000)
    state = game.setConnection(state, state.players[1]!.id, false, 10_000)
    expect(game.advanceClock(state, 10_000 + ARTIST_AWAY_MS - 1).state.stage).toBe('make')
    state = game.advanceClock(state, 10_000 + ARTIST_AWAY_MS).state
    expect(state.stage).toBe('reveal')
    expect(state.scores).toEqual([0, 90, 0])
    state = game.advanceClock(state, state.deadline!).state
    expect(state.turn).toBe(2)
  })

  it('finishes after every turn and ranks by score with shared places', () => {
    let state: DoodleState = start(3)
    for (let guard = 0; guard < 20 && state.phase === 'playing'; guard++) {
      state = game.advanceClock(state, state.deadline!).state
    }
    expect(state.phase).toBe('finished')
    expect(game.getWinnerId(state)).toBeNull()
    expect(game.getPlacements(state).map((p) => p.placement)).toEqual([1, 1, 1])
  })

  it('treats only drawing as a stream action', () => {
    expect(game.isStreamAction!({ type: 'draw' })).toBe(true)
    expect(game.isStreamAction!({ type: 'guess' })).toBe(false)
  })
})
