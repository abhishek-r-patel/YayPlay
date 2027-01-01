import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { GamePlayer } from '../games/adapter'
import TambolaPhoneView from '../games/tambola/PhoneView'
import {
  createTambolaTicket,
  tambolaModule,
  ticketIsValid,
  validPrizeTicket,
  type TambolaState,
  type TambolaTicket,
} from '../games/tambola/logic'

const players: GamePlayer[] = [
  { id: 'p1', name: 'Asha', color: '#b71c1c', avatarId: '01-cat', connected: true },
  { id: 'p2', name: 'Ben', color: '#0d47a1', avatarId: '02-dog', connected: true },
  { id: 'p3', name: 'Chandra', color: '#1b5e20', avatarId: '03-fox', connected: true },
]

const ticket = (): TambolaTicket => [
  [1, 10, null, 30, null, 50, null, 70, null],
  [2, null, 20, null, 40, null, 60, 71, null],
  [null, 11, 21, null, null, 51, 61, null, 81],
]

function ready(prizes = ['full-house-1']): TambolaState {
  const state = tambolaModule.createState('game', players, {}, 0)
  const called = [1, 2, 10, 11, 20, 21, 30, 31, 40, 50, 51, 60, 61, 70, 71, 80, 81]
  return {
    ...state,
    tickets: { p1: [ticket()], p2: [ticket()], p3: [createTambolaTicket()] },
    called,
    draw: [...called, 90],
    nextCallAt: 1000,
    prizes: Object.fromEntries(prizes.map((id) => [id, { playerIds: [], pointsEach: 0 }])),
  }
}

describe('Tambola tickets', () => {
  it('generates 2,000 valid tickets with 15 numbers, five per row and every column used', () => {
    for (let i = 0; i < 2000; i++) expect(ticketIsValid(createTambolaTicket())).toBe(true)
  })

  it('checks every prize against one ticket only', () => {
    const own = ticket()
    const called = own.flat().filter((value): value is number => value !== null)
    expect(validPrizeTicket(own, called.slice(0, 5), 'early-five')).toBe(true)
    expect(validPrizeTicket(own, called, 'four-corners')).toBe(true)
    expect(validPrizeTicket(own, called, 'top-line')).toBe(true)
    expect(validPrizeTicket(own, called, 'middle-line')).toBe(true)
    expect(validPrizeTicket(own, called, 'bottom-line')).toBe(true)
    expect(validPrizeTicket(own, called, 'full-house-1')).toBe(true)
    const firstHalf = own.flat().slice(0, 14).filter((value): value is number => value !== null)
    expect(validPrizeTicket(own, firstHalf, 'full-house-1')).toBe(false)
  })
})

describe('Tambola rules', () => {
  it('marks all called numbers when a returning phone has no saved marks', () => {
    let state = tambolaModule.createState('return', players, {}, 0)
    state = { ...state, called: state.tickets.p1![0]!.flat().filter((value): value is number => value !== null) }
    const markup = renderToStaticMarkup(createElement(TambolaPhoneView, {
      game: tambolaModule.publicSnapshot(state),
      privateState: tambolaModule.privateSnapshot(state, 'p1'),
      playerId: 'p1',
      disabled: false,
      onAction: () => {},
    }))
    expect(markup.match(/class="marked"/g)).toHaveLength(15)
  })

  it('keeps tickets private and public state below the budget', () => {
    const state = tambolaModule.createState('game', players, { tickets: '3' }, 0)
    const publicText = JSON.stringify(tambolaModule.publicSnapshot(state))
    expect(publicText).not.toContain('"tickets"')
    expect(publicText).not.toContain('"draw"')
    expect(publicText.length).toBeLessThan(8000)
    expect(tambolaModule.privateSnapshot(state, 'p1')!.data.tickets).toHaveLength(3)
    expect(tambolaModule.privateSnapshot(state, 'p2')!.data.tickets).not.toEqual(
      tambolaModule.privateSnapshot(state, 'p1')!.data.tickets,
    )
  })

  it('settles shared claims after at least five seconds and shares rounded-up points', () => {
    let state = ready([])
    state = tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'full-house-1', callCount: 17 }, 100).state
    expect(state.nextCallAt).toBe(5100)
    state = tambolaModule.dispatch(state, 'p2', { type: 'claim', prize: 'full-house-1', callCount: 17 }, 200).state
    state = tambolaModule.advanceClock(state, 5099).state
    expect(state.phase).toBe('playing')
    state = tambolaModule.advanceClock(state, 5100).state
    expect(state.phase).toBe('finished')
    expect(state.scores.p1).toBe(20)
    expect(state.scores.p2).toBe(20)
    expect(state.prizes['full-house-1']!.playerIds).toEqual(['p1', 'p2'])
  })

  it('keeps Second Full House closed until the first house settles', () => {
    let state: TambolaState = { ...ready([]), fullHouseTarget: 2 }
    state = tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'full-house-1', callCount: 17 }, 1).state
    const second = tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'full-house-2', callCount: 17 }, 2)
    expect(second.status).toBe('accepted')
    expect(second.state.openClaims['full-house-2']).toBeUndefined()
    state = tambolaModule.advanceClock(state, state.nextCallAt!).state
    expect(state.prizes['full-house-1']?.playerIds).toEqual(['p1'])
    state = { ...state, blockedThrough: {} }
    expect(tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'full-house-2', callCount: state.called.length }, 3).state.openClaims['full-house-2']).toBeUndefined()
  })

  it('accepts a wrong claim and blocks that player for the next two numbers', () => {
    let state = tambolaModule.createState('game', players, {}, 0)
    state = { ...state, called: [1], nextCallAt: 10 }
    const wrong = tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'full-house-1', callCount: 1 }, 1)
    expect(wrong.status).toBe('accepted')
    expect(wrong.state.blockedThrough.p1).toBe(3)
    state = { ...wrong.state, called: [1, 2, 3] }
    expect(tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'early-five', callCount: 3 }, 2).status).toBe('rejected')
    state = { ...state, called: [1, 2, 3, 4] }
    expect(tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'early-five', callCount: 4 }, 2).reason).toBeNull()
  })

  it('rejects a late action and pauses and resumes with the remaining call time', () => {
    let state = tambolaModule.createState('game', players, {}, 100)
    state = { ...state, called: [1], nextCallAt: 1000 }
    expect(tambolaModule.dispatch(state, 'p1', { type: 'claim', prize: 'early-five', callCount: 0 }, 200).status).toBe('rejected')
    state = tambolaModule.hostAction!(state, { type: 'pause' }, 250).state
    expect(state.nextCallAt).toBeNull()
    state = tambolaModule.hostAction!(state, { type: 'resume' }, 1000).state
    expect(state.nextCallAt).toBe(1750)
  })

  it('pauses when everyone disconnects and resumes on a return', () => {
    let state: TambolaState = { ...tambolaModule.createState('game', players, {}, 0), nextCallAt: 700 }
    state = tambolaModule.setConnection(state, 'p1', false, 100)
    state = tambolaModule.setConnection(state, 'p2', false, 200)
    state = tambolaModule.setConnection(state, 'p3', false, 300)
    expect(state.pauseReason).toBe('away')
    expect(state.nextCallAt).toBeNull()
    state = tambolaModule.setConnection(state, 'p2', true, 900)
    expect(state.pauseReason).toBeNull()
    expect(state.nextCallAt).toBe(1300)
  })
})
