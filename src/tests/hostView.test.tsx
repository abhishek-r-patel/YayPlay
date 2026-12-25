import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import HostView from '../games/color-clash/HostView'
import type { PublicGame } from '../games/color-clash/types'

const game: PublicGame = {
  gameId: 'game', version: 1, phase: 'turn', current: 0, direction: 1, activeColor: 'red',
  players: [
    { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
    { id: 'two', name: 'Sam', color: '#0d47a1', connected: false },
    { id: 'three', name: 'Lee', color: '#1b5e20', connected: true },
  ],
  counts: { one: 3, two: 5, three: 5 },
  topCard: { id: 'card', color: 'red', kind: 'number', value: 4 },
  drawCount: 90, callPlayerId: null, callDeadline: null, winnerId: null,
  turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
}

describe('Color Clash TV view', () => {
  it('renders the public turn, top card and player counts without hands', () => {
    const markup = renderToStaticMarkup(<HostView game={game} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(markup).toContain('Alex (Player 1)’s turn')
    expect(markup).toContain('red 4')
    expect(markup).toContain('5 cards')
    expect(markup).toContain('Disconnected')
  })

  it('shows tied standings after a winner', () => {
    const finished: PublicGame = { ...game, phase: 'finished', winnerId: 'one', counts: { one: 0, two: 5, three: 5 } }
    const markup = renderToStaticMarkup(<HostView game={finished} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(markup).toContain('Alex (Player 1)')
    expect(markup).toContain('wins!')
    expect(markup).toContain('#1 ')
    expect(markup).toContain('Sam (Player 2)')
    expect(markup).toContain('Lee (Player 3)')
    expect(markup).toContain('Back to lobby')
  })
})
