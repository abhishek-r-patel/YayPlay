import { describe, expect, it } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import { COURSES, COURSE_HEIGHT, COURSE_WIDTH, type Course, type Point } from '../games/mini-golf-showdown/courses'
import { MAX_STROKES, SHOT_MS, miniGolfModule, type GolfState } from '../games/mini-golf-showdown/logic'
import { BALL_RADIUS, simulateShot } from '../games/mini-golf-showdown/physics'

const players: GamePlayer[] = ['a', 'b'].map((id) => ({ id, name: id, color: '#000000', avatarId: '01-cat', connected: true }))
const start = (holes = '3') => miniGolfModule.createState('g', players, { holes }, 0)
const golfer = (state: GolfState) => state.order[state.turn]!
const shoot = (state: GolfState, angle: number, power: number, now = 0) =>
  miniGolfModule.dispatch(state, state.players[golfer(state)]!.id, { type: 'shot', shot: state.shot, angle, power }, now)

/** Breadth-first search over real shots, keeping one ball position per grid square. */
function strokesToHole(course: Course, limit: number): number | null {
  let frontier: Point[] = [course.tee]
  const seen = new Set<string>()
  for (let stroke = 1; stroke <= limit; stroke++) {
    const next: Point[] = []
    for (const from of frontier) {
      for (let angle = 0; angle < 360; angle += 3) {
        for (let power = 5; power <= 100; power += 5) {
          const shot = simulateShot(course, from, angle, power)
          if (shot.holed) return stroke
          const key = `${Math.round(shot.end.x / 12)},${Math.round(shot.end.y / 12)}`
          if (!seen.has(key)) {
            seen.add(key)
            next.push(shot.end)
          }
        }
      }
    }
    frontier = next
  }
  return null
}

describe('Mini-Golf courses', () => {
  it('has 18 holes with tee and cup clear of obstacles', () => {
    expect(COURSES).toHaveLength(18)
    for (const course of COURSES) {
      for (const spot of [course.tee, course.cup]) {
        expect(spot.x).toBeGreaterThan(BALL_RADIUS)
        expect(spot.x).toBeLessThan(COURSE_WIDTH - BALL_RADIUS)
        expect(spot.y).toBeGreaterThan(BALL_RADIUS)
        expect(spot.y).toBeLessThan(COURSE_HEIGHT - BALL_RADIUS)
        for (const r of [...course.walls, ...course.water, ...course.sand]) {
          const clear = spot.x < r.x - BALL_RADIUS || spot.x > r.x + r.w + BALL_RADIUS ||
            spot.y < r.y - BALL_RADIUS || spot.y > r.y + r.h + BALL_RADIUS
          expect(clear, course.name).toBe(true)
        }
        for (const b of course.bumpers) {
          expect(Math.hypot(spot.x - b.x, spot.y - b.y), course.name).toBeGreaterThan(b.r + BALL_RADIUS)
        }
      }
    }
  })

  it.each(COURSES.map((course) => [course.name, course] as const))('%s can be finished', (_name, course) => {
    expect(strokesToHole(course, 4)).not.toBeNull()
  }, 30_000)
})

describe('Mini-Golf rules', () => {
  it('counts a stroke, sends a short path and passes the turn after the roll', () => {
    const state = start()
    const first = golfer(state)
    const { state: rolling, status } = shoot(state, 0, 20)
    expect(status).toBe('accepted')
    expect(rolling.cards[first]![0]).toBe(1)
    expect(rolling.stage).toBe('rolling')
    expect(JSON.stringify(miniGolfModule.publicSnapshot(rolling)).length).toBeLessThan(8192)
    expect(shoot(rolling, 0, 20).status).toBe('rejected')
    const next = miniGolfModule.advanceClock(rolling, rolling.deadline!).state
    expect(next.stage).toBe('aim')
    expect(golfer(next)).not.toBe(first)
  })

  it('rejects the wrong player, stale shots and bad numbers', () => {
    const state = start()
    const other = state.players[state.order[1]!]!.id
    expect(miniGolfModule.dispatch(state, other, { type: 'shot', shot: state.shot, angle: 0, power: 50 }, 0).status).toBe('rejected')
    const current = state.players[golfer(state)]!.id
    for (const bad of [
      { type: 'shot', shot: state.shot - 1, angle: 0, power: 50 },
      { type: 'shot', shot: state.shot, angle: Number.NaN, power: 50 },
      { type: 'shot', shot: state.shot, angle: 0, power: 101 },
    ]) expect(miniGolfModule.dispatch(state, current, bad, 0).status).toBe('rejected')
  })

  it('adds a penalty stroke for water and keeps the ball where it was', () => {
    const state = { ...start('6'), hole: 4 }
    const from = state.balls[golfer(state)]!
    const atPond = { ...state, balls: state.balls.map(() => ({ ...COURSES[4]!.tee })) }
    const { state: next } = shoot(atPond, 0, 60)
    expect(next.cards[golfer(state)]![4]).toBe(2)
    expect(next.balls[golfer(state)]).toEqual(COURSES[4]!.tee)
    expect(from).toBeDefined()
  })

  it('finishes with idle players: every timeout costs a stroke up to the cap, then ties', () => {
    let state = start()
    let now = 0
    for (let i = 0; i < 200 && state.phase === 'playing'; i++) {
      now += SHOT_MS
      state = miniGolfModule.advanceClock(state, now).state
    }
    expect(state.phase).toBe('finished')
    expect(state.cards).toEqual([[8, 8, 8], [8, 8, 8]])
    expect(miniGolfModule.getWinnerId(state)).toBeNull()
    expect(miniGolfModule.getPlacements(state).map((p) => [p.placement, p.points])).toEqual([[1, 0], [1, 0]])
  })

  it('ranks by fewest strokes and lets the leader shoot first on the next hole', () => {
    const base = start()
    const state: GolfState = {
      ...base,
      order: [0, 1],
      stage: 'holeEnd',
      cards: [[5, 0, 0], [2, 0, 0]],
      deadline: 0,
    }
    const next = miniGolfModule.advanceClock(state, 0).state
    expect(next.order).toEqual([1, 0])
    const done: GolfState = { ...next, phase: 'finished', cards: [[5, 3, MAX_STROKES], [2, 3, 3]] }
    expect(miniGolfModule.getWinnerId(done)).toBe('b')
    expect(miniGolfModule.getPlacements(done).map((p) => p.placement)).toEqual([2, 1])
  })
})
