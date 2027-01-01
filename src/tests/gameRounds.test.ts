import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NEXT_ROUND_MS } from '../games/adapter'
import type { GameModule, GamePlayer, GenericPublicState } from '../games/adapter'
import { findGameAdapter } from '../games/adapters'
import { isLocalPlayersTurn, myMatchResult, myRoundResult, timeLeft, turnOrder } from '../games/gameInfo'
import { bestColumns } from '../games/layout'
import { gameCue } from '../games/useGameSounds'

const people = (count: number): GamePlayer[] => Array.from({ length: count }, (_, i) => ({
  id: `p${i + 1}`, name: `Player ${i + 1}`, color: '#b71c1c', avatarId: '01-cat', connected: true,
}))

const screen = (change: Partial<GenericPublicState> = {}): GenericPublicState => ({
  gameKey: 'quiz-show', gameId: 'g', version: 1, phase: 'playing', players: people(2), winnerId: null,
  walkover: false, turnDeadline: null, data: {}, ...change,
})

/** Plays a quiz question to its answer, with the first player right and the second wrong. */
function quizAtReveal() {
  const quiz = findGameAdapter('quiz-show')!
  let state = quiz.createState('g', people(2), { rounds: '5' }, 0)
  const right = state.questions[0].correctIndex as number
  state = quiz.dispatch(state, 'p1', { type: 'answer', choice: right }, 1000).state
  state = quiz.dispatch(state, 'p2', { type: 'answer', choice: (right + 1) % 4 }, 2000).state
  return { quiz, state }
}

describe('rounds that move on by themselves', () => {
  it('shows each player their points, waits 8 seconds and ignores a player asking to skip', () => {
    const { quiz, state } = quizAtReveal()
    const shown = quiz.publicSnapshot(state)
    expect(shown.nextRound).toBe(true)
    expect(shown.turnDeadline).toBe(2000 + NEXT_ROUND_MS)
    expect(shown.roundPoints![0]).toBeGreaterThan(0)
    expect(shown.roundPoints![1]).toBe(0)
    expect(myRoundResult(shown, 'p1')!.title).toBe(`Correct! +${shown.roundPoints![0]}`)
    expect(myRoundResult(shown, 'p2')!.title).toBe('Not this time')

    expect(quiz.dispatch(state, 'p2', { type: 'next-round' }, 3000).status).toBe('rejected')
    expect(quiz.advanceClock(state, 2000 + NEXT_ROUND_MS - 1).changed).toBe(false)
    const next = quiz.advanceClock(state, 2000 + NEXT_ROUND_MS)
    expect(next.state.round).toBe(2)
    const fresh = quiz.publicSnapshot(next.state)
    expect(fresh.nextRound).toBe(false)
    expect(fresh.roundPoints).toBeUndefined()
  })

  it('lets the host screen skip the wait, but not a round still being played', () => {
    const { quiz, state } = quizAtReveal()
    const skipped = quiz.hostAction!(state, { type: 'next-round' }, 2500)
    expect(skipped.status).toBe('accepted')
    expect(skipped.state.round).toBe(2)
    expect(quiz.hostAction!(skipped.state, { type: 'next-round' }, 2600).status).toBe('rejected')
  })

  it('carries on from a match saved before rounds moved on by themselves', () => {
    const { quiz, state } = quizAtReveal()
    const { auto: _auto, ...saved } = state
    const resumed = quiz.advanceClock(saved, 50_000)
    expect(resumed.changed).toBe(true)
    expect(quiz.publicSnapshot(resumed.state).turnDeadline).toBe(50_000 + NEXT_ROUND_MS)
    expect(quiz.advanceClock(resumed.state, 50_000 + NEXT_ROUND_MS).state.round).toBe(2)
  })

  it('counts chips won and lost in Make 21, including the stake', () => {
    const game = findGameAdapter('make-21') as GameModule<any>
    let state = game.createState('g', people(2), {}, 0)
    for (const id of ['p1', 'p2']) state = game.dispatch(state, id, { type: 'bet', amount: 50 }, 0).state
    for (let i = 0; i < 20 && state.stage === 'acting'; i++) {
      state = game.dispatch(state, state.players[state.activePlayerIndex].id, { type: 'stand' }, 100).state
    }
    const shown = game.publicSnapshot(state)
    expect(shown.nextRound).toBe(true)
    expect(shown.roundPoints).toEqual(people(2).map(({ id }) => state.chips[id] - 1000))
  })

  it.each(['quiz-show', 'colour-clash', 'simon-says', 'fib-finder', 'word-rush', 'category-crunch'])(
    '%s never stops for a tap between rounds', (key) => {
      const game = findGameAdapter(key) as GameModule<any>
      let now = 0
      let state = game.createState('g', people(2), {}, now)
      let waits = 0
      let wasWaiting = false
      for (let step = 0; step < 4000 && game.getPhase(state) === 'playing'; step++) {
        const waiting = game.publicSnapshot(state).nextRound === true
        if (waiting && !wasWaiting) waits += 1
        wasWaiting = waiting
        now += 1000
        state = game.advanceClock(state, now).state
      }
      expect(waits).toBeGreaterThan(0)
      expect(game.getPhase(state)).toBe('finished')
    })
})

describe('whose turn it is', () => {
  it('names nobody while everyone places ships or looks at a result', () => {
    const placing = screen({ gameKey: 'battleships', data: { stage: 'placing', current: 0 } })
    expect(isLocalPlayersTurn(placing, 'p1')).toBe(false)
    expect(turnOrder(placing)).toEqual({ current: null, next: null })
    expect(isLocalPlayersTurn({ ...placing, data: { stage: 'battle', current: 0 } }, 'p1')).toBe(true)
    expect(isLocalPlayersTurn(screen({ gameKey: 'make-21', data: { stage: 'betting', activePlayerIndex: 0 } }), 'p1')).toBe(false)
  })
})

describe('countdowns', () => {
  it('shows the time the host sent, but keeps Snap and moving balls unannounced', () => {
    expect(timeLeft(screen({ remainingMs: 5000 }))).toBe(5000)
    expect(timeLeft(screen({ remainingMs: 5000, data: { remainingMs: 3000 } }))).toBe(3000)
    expect(timeLeft(screen({ gameKey: 'snap', remainingMs: 5000 }))).toBeNull()
    expect(timeLeft(screen({ remainingMs: 5000, data: { stage: 'rolling' } }))).toBeNull()
    expect(timeLeft(screen({ phase: 'finished', remainingMs: 5000 }))).toBeNull()
  })

  it.each(['bomb-pass', 'hot-potato-meteor'])('%s keeps its fuse secret', (key) => {
    const game = findGameAdapter(key) as GameModule<any>
    const shown = game.publicSnapshot(game.createState('g', people(3), {}, 0))
    expect(shown.turnDeadline).toBeNull()
    expect(timeLeft(shown)).toBeNull()
  })
})

describe('results for one player', () => {
  const finished = (change: Partial<GenericPublicState>) => screen({ phase: 'finished', ...change })
  it('says how the match went for them', () => {
    expect(myMatchResult(finished({ winnerId: 'p1', places: [1, 2] }), 'p1').title).toBe('You won!')
    expect(myMatchResult(finished({ winnerId: 'p1', places: [1, 2] }), 'p2').title).toBe('You came 2nd')
    expect(myMatchResult(finished({ places: [1, 1] }), 'p2').title).toBe('It’s a draw!')
    expect(myMatchResult(finished({ data: { teamWon: true } }), 'p2').title).toBe('Your team won!')
    expect(myMatchResult(finished({ winnerId: 'p1', places: [1, 2] }), 'someone-watching').title).toBe('Player 1 wins!')
  })
})

describe('sounds', () => {
  const before = screen({ gameKey: 'dots-and-boxes', data: { current: 1, notice: 'a' } })
  it('calls the player whose turn starts, and only them', () => {
    const now = { ...before, version: 2, data: { current: 0, notice: 'b' } }
    expect(gameCue(before, now, 'p1')).toBe('yourTurn')
    expect(gameCue(before, now, 'p2')).toBeNull()
    expect(gameCue(now, { ...now, version: 3 }, 'p1')).toBeNull()
  })
  it('tells right from wrong on each phone, and celebrates a win once', () => {
    const question = screen({ data: { stage: 'question', round: 1 } })
    const reveal = screen({ nextRound: true, roundPoints: [120, 0], data: { stage: 'reveal', round: 1 } })
    expect(gameCue(question, reveal, 'p1')).toBe('right')
    expect(gameCue(question, reveal, 'p2')).toBe('wrong')
    const over = screen({ phase: 'finished', winnerId: 'p1', places: [1, 2] })
    expect(gameCue(question, over, 'p1')).toBe('winFanfare')
    expect(gameCue(question, over, 'p2')).toBe('matchOver')
    expect(gameCue(over, { ...over, version: 2 }, 'p1')).toBeNull()
  })
})

describe('fitting tiles', () => {
  it('keeps every tile inside the space and prefers full rows', () => {
    expect(bestColumns(16, 340, 420, 1, 8).columns).toBe(4)
    for (const count of [1, 7, 12, 20, 52]) {
      const { columns, size } = bestColumns(count, 340, 420, 0.7, 6)
      const rows = Math.ceil(count / columns)
      expect(size).toBeGreaterThan(20)
      expect(columns * size + 6 * (columns - 1)).toBeLessThanOrEqual(340.001)
      expect(rows * (size / 0.7) + 6 * (rows - 1)).toBeLessThanOrEqual(420.001)
    }
  })
})

describe('3D or 2D', () => {
  beforeEach(() => {
    vi.resetModules()
    const saved = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value),
    })
  })
  const load = () => import('../platform/lib/boardView')

  it('remembers a choice after a reload and never overrides a person who chose 3D', async () => {
    const first = await load()
    expect(first.readBoardView()).toBeNull()
    first.saveBoardView('3d')
    first.reportSlowDrawing()
    vi.resetModules()
    expect((await load()).readBoardView()).toBe('3d')
  })

  it('moves a slow screen to 2D but leaves a fast one alone', async () => {
    const view = await load()
    const run = (frameMs: number) => {
      const slow = vi.fn()
      const watch = view.slowFrameWatch(slow)
      for (let now = 0; now < 9000; now += frameMs) watch(now)
      return slow
    }
    expect(run(16)).not.toHaveBeenCalled()
    expect(run(100)).toHaveBeenCalled()
    view.reportSlowDrawing()
    expect(view.readBoardView()).toBe('2d-auto')
  })

  it('does not mistake a hidden page for a slow one', async () => {
    const view = await load()
    const slow = vi.fn()
    const watch = view.slowFrameWatch(slow)
    let now = 0
    for (let hide = 0; hide < 5; hide++) {
      now += 20_000
      for (let frame = 0; frame < 120; frame++) watch(now += 16)
    }
    expect(slow).not.toHaveBeenCalled()
  })

  it('moves a screen that needs seconds for each picture to 2D', async () => {
    const view = await load()
    const slow = vi.fn()
    const watch = view.slowFrameWatch(slow)
    for (let now = 2000; now <= 10_000; now += 2000) watch(now)
    expect(slow).toHaveBeenCalledOnce()
  })
})
