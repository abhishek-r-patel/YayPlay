import { describe, expect, it } from 'vitest'
import { fibFinderModule } from '../games/fib-finder/logic'
import { make21Module } from '../games/make-21/logic'
import { passThePoisonModule } from '../games/pass-the-poison/logic'
import { wordRushModule } from '../games/word-rush/logic'
import { finalPlacements, setPlayerConnection, startGame, tick } from '../games/yuno/logic'

const players = [
  { id: 'p1', name: 'Asha', color: '#e53935', avatarId: '08-star' as const, connected: true },
  { id: 'p2', name: 'Ben', color: '#1e88e5', avatarId: '08-star' as const, connected: true },
  { id: 'p3', name: 'Cara', color: '#43a047', avatarId: '08-star' as const, connected: true },
]

describe('game review fixes', () => {
  it('Fib Finder choice ids do not reveal the true answer', () => {
    let state = fibFinderModule.createState('ff', players, { rounds: '3' }, 0)
    players.forEach((player, index) => {
      state = fibFinderModule.dispatch(state, player.id, { type: 'submit-fib', text: `Fake${index}` }, index).state
    })
    expect(state.stage).toBe('voting')
    expect(state.choices.map((choice) => choice.id)).toEqual(['choice-0', 'choice-1', 'choice-2', 'choice-3'])
  })

  it('Word Rush waits for every connected player before ending a round early', () => {
    let state = wordRushModule.createState('wr', players, {}, 0)
    state = wordRushModule.setConnection(state, 'p3', false, 1)
    state = wordRushModule.dispatch(state, 'p1', { type: 'finish-round' }, 2).state
    expect(state.stage).toBe('typing')
    state = wordRushModule.dispatch(state, 'p2', { type: 'finish-round' }, 3).state
    expect(state.stage).toBe('reveal')
  })

  it('Make 21 does not give a turn to a player with no chips', () => {
    let state = make21Module.createState('m21', players.slice(0, 2), { turnSeconds: 'off' }, 0)
    state = { ...state, chips: { p1: 0, p2: 1000 } }
    state = make21Module.dispatch(state, 'p1', { type: 'bet', amount: 0 }, 1).state
    state = make21Module.dispatch(state, 'p2', { type: 'bet', amount: 50 }, 2).state
    expect(state.hands.p1![0]!.status).toBe('stand')
    if (state.stage === 'acting') expect(state.activePlayerIndex).toBe(1)
  })

  it('Pass the Poison places later eliminations higher', () => {
    const state = {
      ...passThePoisonModule.createState('pp', players, {}, 0),
      lives: { p1: 0, p2: 2, p3: 0 },
      eliminated: ['p1', 'p3'],
    }
    const places = Object.fromEntries(passThePoisonModule.getPlacements(state)
      .map((entry) => [entry.playerId, entry.placement]))
    expect(places).toEqual({ p2: 1, p3: 2, p1: 3 })
  })

  it('yUno ranks a zero-point quick-game winner alone in first', () => {
    const state = startGame(players, { turnSeconds: null, matchFormat: 'quick-game' })
    state.phase = 'finished'
    state.winnerId = 'p2'
    expect(finalPlacements(state).map((entry) => entry.placement)).toEqual([2, 1, 2])
  })

  it('yUno keeps the drawn card when the chooser stays disconnected', () => {
    const state = startGame(players, { turnSeconds: null })
    const chooser = state.players[state.current]!
    state.phase = 'draw-choice'
    state.drawnChoice = { playerId: chooser.id, card: state.hands[chooser.id]![0]! }
    const away = setPlayerConnection(state, chooser.id, false, 1_000)
    expect(away.disconnectDeadline).toBe(61_000)
    const moved = tick(away, 61_000)
    expect(moved.phase).toBe('turn')
    expect(moved.drawnChoice).toBeNull()
    expect(moved.players[moved.current]!.id).not.toBe(chooser.id)
  })
})
