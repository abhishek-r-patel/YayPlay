import { describe, expect, it } from 'vitest'
import type { GamePlayer } from '../games/adapter'
import { sneakPeekModule as game, type SneakCard, type SneakState } from '../games/sneak-peek/logic'

const players: GamePlayer[] = ['p1', 'p2', 'p3'].map((id) => ({
  id, name: id.toUpperCase(), color: '#000', avatarId: 'a', connected: true,
}))
const card = (rank: string, suit: SneakCard['suit'] = '♠'): SneakCard => ({ id: `${rank}${suit}`, rank, suit })
const hand = (...ranks: string[]) => ranks.map((rank) => card(rank))

function play(state: SneakState, actorId: string, action: object, now = 1000): SneakState {
  const outcome = game.dispatch(state, actorId, action, now)
  expect(outcome.reason).toBeNull()
  return outcome.state
}

function started(settings: Record<string, string> = { turnSeconds: '30' }): SneakState {
  let state = game.createState('sp', players, settings, 0)
  for (const player of players) state = play(state, player.id, { type: 'peek-start' })
  return {
    ...state,
    hands: { p1: hand('2', '3', '4', '5'), p2: hand('6', '6', '6', '6'), p3: hand('9', '9', '9', '9') },
  }
}

const seen = (state: SneakState, id: string) =>
  (game.privateSnapshot(state, id)!.data.seen as Array<{ ownerId: string; slot: number; card: SneakCard }>)

describe('sneak peek', () => {
  it('shows each player only their own two cards, then hides them', () => {
    let state = game.createState('sp', players, { turnSeconds: '30' }, 0)
    state = play(state, 'p1', { type: 'peek-start' }, 100)
    expect(seen(state, 'p1').map((entry) => [entry.ownerId, entry.slot])).toEqual([['p1', 2], ['p1', 3]])
    expect(seen(state, 'p2')).toEqual([])
    const publicJson = JSON.stringify(game.publicSnapshot(state))
    for (const secret of Object.values(state.hands).flat()) {
      if (secret.id !== state.discard[0]!.id) expect(publicJson).not.toContain(`"${secret.id}"`)
    }
    expect(seen(game.advanceClock(state, 5_100).state, 'p1')).toEqual([])
    const late = game.advanceClock(state, 30_000).state
    expect(late.stage).toBe('turn')
    expect(seen(late, 'p2')).toHaveLength(2)
  })

  it('keeps the drawn card private and applies the peek, swap and king powers', () => {
    let state: SneakState = { ...started(), deck: [card('9'), card('J'), card('K'), card('2')] }
    state = play(state, 'p1', { type: 'draw' })
    expect(game.privateSnapshot(state, 'p1')!.data.drawn).toEqual(card('9'))
    expect(game.privateSnapshot(state, 'p2')!.data.drawn).toBeNull()
    state = play(state, 'p1', { type: 'discard' })
    expect(game.dispatch(state, 'p1', { type: 'power', targetId: 'p1', slot: 0 }, 1000).status).toBe('rejected')
    state = play(state, 'p1', { type: 'power', targetId: 'p3', slot: 1 })
    expect(seen(state, 'p1')).toEqual([{ ownerId: 'p3', slot: 1, card: card('9') }])

    state = play(play(state, 'p2', { type: 'draw' }), 'p2', { type: 'discard' })
    state = play(state, 'p2', { type: 'power', ownSlot: 0, targetId: 'p1', slot: 0 })
    expect([state.hands.p1![0]!.rank, state.hands.p2![0]!.rank]).toEqual(['6', '2'])

    state = play(play(state, 'p3', { type: 'draw' }), 'p3', { type: 'discard' })
    state = play(state, 'p3', { type: 'power', targetId: 'p2', slot: 0 })
    expect(state.players[state.current]!.id).toBe('p3')
    state = play(state, 'p3', { type: 'power', ownSlot: 3 })
    expect([state.hands.p3![3]!.rank, state.hands.p2![0]!.rank]).toEqual(['2', '9'])
  })

  it('gives others one more turn after a call, locks the caller and adds 10 to a wrong call', () => {
    let state: SneakState = { ...started(), current: 1, deck: [card('J'), card('2')] }
    state = play(state, 'p2', { type: 'call' })
    state = play(play(state, 'p3', { type: 'draw' }), 'p3', { type: 'discard' })
    expect(game.dispatch(state, 'p3', { type: 'power', ownSlot: 0, targetId: 'p2', slot: 0 }, 1000).status).toBe('rejected')
    state = play(state, 'p3', { type: 'skip' })
    state = play(play(state, 'p1', { type: 'draw' }), 'p1', { type: 'discard' })
    expect(state.phase).toBe('finished')
    expect(state.totals).toEqual({ p1: 14, p2: 34, p3: 36 })
    expect(state.winnerId).toBe('p1')
    expect(game.getPlacements(state).map((p) => [p.playerId, p.placement, p.points]))
      .toEqual([['p1', 1, 86], ['p2', 2, 66], ['p3', 3, 64]])
  })

  it('plays several rounds and reports a tie with no winner', () => {
    let state = started({ turnSeconds: '30', matchLength: '3' })
    state = { ...state, round: 3, hands: { p1: hand('2', '2', '2', '2'), p2: hand('2', '2', '2', '2'), p3: hand('K', 'K', 'K', 'K') } }
    state = play(state, 'p1', { type: 'call' })
    state = play(state, 'p2', { type: 'take', slot: 0 })
    state = { ...state, hands: { ...state.hands, p2: hand('2', '2', '2', '2') } }
    state = game.advanceClock(state, 99_000).state
    expect(state.phase).toBe('finished')
    // p1 called without the single lowest total, so only p2 is lowest.
    expect(state.winnerId).toBe('p2')

    const tied = game.advanceClock({
      ...started(), callerId: 'p3', finalTurnsLeft: 1, deadline: 0,
      hands: { p1: hand('A', 'A', 'A', 'A'), p2: hand('A', 'A', 'A', 'A'), p3: hand('K', 'K', 'K', 'K') },
    }, 1).state
    expect(tied.winnerId).toBeNull()
    expect(game.getPlacements(tied).filter((p) => p.placement === 1)).toHaveLength(2)

    const next = game.advanceClock({ ...tied, phase: 'playing', deadline: 10, roundLimit: null }, 10).state
    expect([next.stage, next.round, next.callerId]).toEqual(['peek', 2, null])
  })

  it('never stalls on an absent player when the timer is off', () => {
    let state = started({ turnSeconds: 'off' })
    expect(state.deadline).toBeNull()
    state = game.setConnection(state, 'p1', false, 2000)
    expect(state.deadline).toBe(62_000)
    expect(game.setConnection(state, 'p1', true, 3000).deadline).toBeNull()
    state = game.advanceClock(state, 62_000).state
    expect(state.players[state.current]!.id).toBe('p2')
  })

  it('reshuffles the discard pile when the deck is empty', () => {
    const state = play({ ...started(), deck: [], discard: [card('2'), card('3'), card('4')] }, 'p1', { type: 'draw' })
    expect([state.drawn, ...state.deck].map((c) => c!.rank).sort()).toEqual(['2', '3'])
    expect(state.discard).toEqual([card('4')])
  })
})
