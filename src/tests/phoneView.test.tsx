import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PhoneView from '../games/yuno/PhoneView'
import type { PublicGame } from '../games/yuno/types'
import type { PrivateHand } from '../platform/types/room'

const game: PublicGame = {
  gameId: 'game', version: 2, round: 1, dealer: 0, phase: 'turn', current: 0,
  direction: 1, activeColor: 'red',
  players: [
    { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
    { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
  ],
  eligiblePlayerIds: ['one', 'two'], scores: { one: 0, two: 0 }, dqPlayerIds: [],
  counts: { one: 1, two: 7 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
  drawCount: 90, challengePlayerId: null, challengeDeadline: null,
  drawnCardPlayable: false, lastCardPlayerId: null,
  roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
  turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
}
const hand: PrivateHand = {
  gameId: 'game', version: 2, cards: [{ id: 'card', color: 'red', kind: 'number', value: 7 }],
  playableCardIds: ['card'], drawnCardId: null, challengeReveal: null,
}

function render(playerId: string, playerHand: PrivateHand | null, override: Partial<PublicGame> = {}) {
  return renderToStaticMarkup(<PhoneView game={{ ...game, ...override }} hand={playerHand}
    playerId={playerId} connected pending={false} onAction={() => {}} />)
}

describe('Yuno phone view', () => {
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

  it('shows round completion to spectators without private-hand sync', () => {
    const markup = render('spectator', null, {
      phase: 'round-ended',
      roundWinnerId: 'one',
      roundPoints: 42,
    })
    expect(markup).toContain('Round complete. The host starts the next deal.')
    expect(markup).not.toContain('Watching ·')
  })

  it('shows call and catch controls without a fixed countdown', () => {
    expect(render('one', hand, { lastCardPlayerId: 'one' })).toContain('Call last card!')
    expect(render('one', hand, { lastCardPlayerId: 'two' })).toContain('Catch missed call')
  })

  it('shows accept/challenge only to the affected Wild Draw Four player', () => {
    const markup = render('one', hand, {
      phase: 'challenge', challengePlayerId: 'one', challengeDeadline: Date.now() + 60_000,
    })
    expect(markup).toContain('Accept four')
    expect(markup).toContain('Challenge')
    expect(render('two', { ...hand, cards: [] }, {
      phase: 'challenge', challengePlayerId: 'one', challengeDeadline: Date.now() + 60_000,
    })).not.toContain('Accept four')
  })
})
