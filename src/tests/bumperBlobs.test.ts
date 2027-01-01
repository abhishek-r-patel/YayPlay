import { describe, expect, it } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import {
  AIM_MS, MAX_TURNS, START_RADIUS, bumperBlobsModule, roundPoints, type BumperState,
} from '../games/bumper-blobs/logic'
import { MAX_SPEED, simulateLaunch } from '../games/bumper-blobs/physics'

const players = (count: number): GamePlayer[] => 'abcdefgh'.slice(0, count).split('')
  .map((id) => ({ id, name: id, color: '#000000', avatarId: '01-cat', connected: true }))
const start = (count = 3) => bumperBlobsModule.createState('g', players(count), { rounds: '3' }, 0)
const act = (state: BumperState, id: string, action: Record<string, unknown>) =>
  bumperBlobsModule.dispatch(state, id, { shot: state.shot, ...action }, 0)
const stay = (state: BumperState, id: string) => act(state, id, { type: 'aim', angle: 0, power: 0 })
const tick = (state: BumperState) => bumperBlobsModule.advanceClock(state, state.deadline!).state
const spread = (state: BumperState): BumperState => ({
  ...state,
  blobs: [{ x: -20, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 25 }].slice(0, state.players.length),
})

describe('Bumper Blobs physics', () => {
  it('passes a hit on to the other blob and drops blobs that leave the platform', () => {
    const result = simulateLaunch(
      [{ x: 0, y: 0 }, { x: 30, y: 0 }],
      [{ x: MAX_SPEED, y: 0 }, { x: 0, y: 0 }],
      [false, false],
      40,
    )
    expect(result.fell).toEqual([false, true])
    expect(result.end[0]!.x).toBeLessThan(30)
  })

  it('keeps the path message well under the 8 KiB limit', () => {
    const count = 8
    const start = Array.from({ length: count }, (_, i) => ({
      x: Math.cos((i * Math.PI * 2) / count) * 30,
      y: Math.sin((i * Math.PI * 2) / count) * 30,
    }))
    const result = simulateLaunch(start, start.map((p) => ({ x: -p.x * 3, y: -p.y * 3 })), start.map(() => false), START_RADIUS)
    expect(JSON.stringify(result.paths).length).toBeLessThan(4_000)
  })
})

describe('Bumper Blobs rules', () => {
  it('keeps aims secret and launches once everyone has locked in', () => {
    let state = spread(start())
    state = act(state, 'a', { type: 'aim', angle: 123, power: 57 }).state
    const data = bumperBlobsModule.publicSnapshot(state).data
    expect(data.readyIds).toEqual(['a'])
    expect(JSON.stringify(data)).not.toContain('123')
    expect(act(state, 'a', { type: 'aim', angle: 0, power: 0 }).status).toBe('rejected')
    state = stay(stay(state, 'b').state, 'c').state
    expect(state.stage).toBe('rolling')
  })

  it('refuses bad or late actions', () => {
    const state = start()
    expect(act(state, 'a', { type: 'aim', angle: Number.NaN, power: 10 }).status).toBe('rejected')
    expect(act(state, 'a', { type: 'aim', angle: 0, power: 101 }).status).toBe('rejected')
    expect(act(state, 'a', { type: 'nudge', targetId: 'b', angle: 0 }).status).toBe('rejected')
    expect(bumperBlobsModule.dispatch(state, 'a', { type: 'aim', shot: state.shot - 1, angle: 0, power: 1 }, 0).status).toBe('rejected')
  })

  it('leaves a blob with no aim where it is and does not wait for a disconnected player', () => {
    let state = spread(start())
    const before = state.blobs
    expect(bumperBlobsModule.advanceClock(state, AIM_MS - 1).changed).toBe(false)
    expect(tick(state).blobs).toEqual(before)

    state = stay(stay(state, 'a').state, 'b').state
    state = bumperBlobsModule.setConnection(state, 'c', false, 0)
    expect(bumperBlobsModule.advanceClock(state, 1).state.stage).toBe('rolling')
  })

  it('lets a ghost nudge a living blob, but not another ghost', () => {
    let state: BumperState = { ...spread(start()), fellOn: [null, null, 1] }
    expect(act(state, 'c', { type: 'aim', angle: 0, power: 50 }).status).toBe('rejected')
    expect(act(state, 'c', { type: 'nudge', targetId: 'c', angle: 0 }).status).toBe('rejected')
    state = act(state, 'c', { type: 'nudge', targetId: 'a', angle: 0 }).state
    state = stay(stay(state, 'a').state, 'b').state
    expect(state.blobs[0]!.x).toBeGreaterThan(-20)
    expect(state.blobs[1]).toEqual({ x: 20, y: 0 })
  })

  it('shrinks the platform and drops a blob left outside the new edge', () => {
    let state: BumperState = { ...spread(start()), blobs: [{ x: -20, y: 0 }, { x: 48, y: 0 }, { x: 0, y: 25 }] }
    state = tick(tick(state))
    expect(state.radius).toBeLessThan(START_RADIUS)
    expect(state.fellOn).toEqual([null, 1, null])
    expect(state.stage).toBe('aim')
  })

  it('scores one point per blob outlasted plus two for the longest survivors', () => {
    expect(roundPoints([null, 1, 3])).toEqual([4, 0, 1])
    expect(roundPoints([2, 2, 1])).toEqual([3, 3, 0])
    expect(roundPoints([null, null])).toEqual([2, 2])
  })

  it('ends a round after the last turn and finishes after the chosen rounds', () => {
    let state: BumperState = { ...spread(start(2)), turn: MAX_TURNS }
    state = tick(tick(state))
    expect(state.stage).toBe('roundEnd')
    expect(state.scores).toEqual([2, 2])
    state = tick(state)
    expect([state.round, state.turn, state.radius]).toEqual([1, 1, START_RADIUS])

    state = tick({ ...state, stage: 'roundEnd', round: 2, scores: [5, 2], deadline: 0 })
    expect(state.phase).toBe('finished')
    expect(bumperBlobsModule.getWinnerId(state)).toBe('a')
    expect(bumperBlobsModule.getPlacements(state).map((p) => p.placement)).toEqual([1, 2])
  })
})
