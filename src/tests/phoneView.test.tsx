import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PhoneView from '../games/color-clash/PhoneView'
import type { PublicGame } from '../games/color-clash/types'
import type { PrivateHand } from '../platform/types/room'

const game: PublicGame = {
  gameId: 'game', version: 2, phase: 'turn', current: 0, direction: 1, activeColor: 'red',
  players: [
    { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
    { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
  ],
  counts: { one: 1, two: 7 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
  drawCount: 90, callPlayerId: null, callDeadline: null, winnerId: null,
  turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
}
const hand: PrivateHand = {
  gameId: 'game', version: 2, cards: [{ id: 'card', color: 'red', kind: 'number', value: 7 }],
  playableCardIds: ['card'],
}

function render(playerId: string, playerHand: PrivateHand | null) {
  return renderToStaticMarkup(<PhoneView game={game} hand={playerHand} playerId={playerId} connected pending={false} onAction={() => {}} />)
}

describe('Color Clash phone view', () => {
  it('only enables a matching version of the player hand', () => {
    expect(render('one', hand)).toContain('Your turn')
    expect(render('one', { ...hand, version: 1 })).toContain('Syncing your cards')
    expect(render('one', { ...hand, version: 1 })).not.toContain('Draw card')
  })

  it('shows spectators only the public game', () => {
    const markup = render('spectator', hand)
    expect(markup).toContain('Watching')
    expect(markup).not.toContain('Red 7')
    expect(markup).not.toContain('Draw card')
  })

  it('shows the last-card countdown without an em dash', () => {
    const calling = { ...game, phase: 'call' as const, callPlayerId: 'one', callDeadline: Date.now() + 5000 }
    const markup = renderToStaticMarkup(<PhoneView game={calling} hand={hand} playerId="one" connected pending={false} onAction={() => {}} />)
    expect(markup).toContain('Call now: approximately')
    expect(markup).not.toContain('—')
  })
})
