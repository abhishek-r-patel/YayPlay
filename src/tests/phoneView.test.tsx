import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PhoneView from '../games/yuno/PhoneView'
import type { PublicGame } from '../games/yuno/types'
import type { PrivateHand } from '../platform/types/room'

const game: PublicGame = {
  gameId: 'game', version: 2, round: 1, dealer: 0, matchFormat: 'classic-500', finishedOrder: [],
  phase: 'turn', current: 0,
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

describe('yUno phone view', () => {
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
    expect(markup).toContain('ROUND COMPLETE')
    expect(markup).toContain('The host starts the next deal.')
    expect(markup).not.toContain('Watching ·')
  })

  it('distinguishes the round winner and other players on phones', () => {
    const winner = render('one', hand, {
      phase: 'round-ended',
      roundWinnerId: 'one',
      roundPoints: 42,
    })
    const other = render('two', hand, {
      phase: 'round-ended',
      roundWinnerId: 'one',
      roundPoints: 42,
    })
    expect(winner).toContain('phone-round-winner')
    expect(winner).toContain('You won the round!')
    expect(other).toContain('phone-round-other')
    expect(other).toContain('Alex won this round.')
    expect(other).toContain('42 points')
  })

  it('shows call and catch controls without a fixed countdown', () => {
    expect(render('one', hand, { lastCardPlayerId: 'one' })).toContain('Call last card!')
    expect(render('one', hand, { lastCardPlayerId: 'two' })).toContain('Catch missed call')
  })

  it('shows phone countdowns and lets a third player catch during a challenge', () => {
    const gameOverride = {
      phase: 'challenge' as const,
      current: 0,
      challengePlayerId: 'two',
      challengeDeadline: Date.now() + 30_000,
      lastCardPlayerId: 'one',
    }
    const markup = render('two', { ...hand, cards: [] }, gameOverride)
    expect(markup).toContain('DECISION')
    expect(markup).toContain('role="timer"')
    expect(markup).toContain('Catch missed call')
    const catcher = render('three', hand, {
      ...gameOverride,
      players: [
        ...game.players,
        { id: 'three', name: 'Lee', color: '#1b5e20', connected: true },
      ],
      eligiblePlayerIds: ['one', 'two', 'three'],
      scores: { one: 0, two: 0, three: 0 },
      counts: { one: 1, two: 7, three: 4 },
    })
    expect(catcher).toContain('Catch missed call')
  })

  it('shows a normal turn countdown before the action controls', () => {
    const markup = render('one', hand, {
      turnDeadline: Date.now() + 25_000,
      turnDurationMs: 30_000,
    })
    expect(markup).toContain('TURN')
    expect(markup).toContain('role="timer"')
    expect(markup.indexOf('role="timer"')).toBeLessThan(markup.indexOf('Draw card'))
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

  it('enables challenge controls when the affected player is not the normal current player', () => {
    const markup = render('two', { ...hand, cards: [] }, {
      phase: 'challenge',
      current: 0,
      challengePlayerId: 'two',
      challengeDeadline: Date.now() + 60_000,
    })
    expect(markup).toContain('Accept four')
    expect(markup).toContain('Challenge')
    expect(markup).not.toContain('disabled=""')
  })

  it('includes color-blind shape symbols and shortcut hints on opening wild choices', () => {
    const markup = render('one', hand, { phase: 'opening', current: 0 })
    expect(markup).toContain('● Red')
    expect(markup).toContain('◆ Blue')
    expect(markup).toContain('■ Green')
    expect(markup).toContain('▲ Yellow')
    expect(markup).toContain('1')
    expect(markup).toContain('4')
  })

  it('skips ineligible players in the phone turn rail', () => {
    const markup = render('one', hand, {
      players: [
        { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
        { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
        { id: 'three', name: 'Lee', color: '#1b5e20', connected: true },
      ],
      eligiblePlayerIds: ['one', 'three'],
      dqPlayerIds: ['two'],
      counts: { one: 2, two: 0, three: 4 },
      current: 0,
      direction: 1,
    })
    expect(markup).toContain('<span>Next</span><strong>Lee</strong>')
    expect(markup).not.toContain('<strong>Sam</strong>')
  })

  it('shows placement banner to finished players in full-podium mode', () => {
    const markup = render('one', { ...hand, cards: [] }, {
      matchFormat: 'full-podium',
      phase: 'turn',
      current: 1,
      finishedOrder: ['one'],
      eligiblePlayerIds: ['two'],
    })
    expect(markup).toContain('You finished 1st!')
  })

  it('formats wild top cards without duplicating the word Wild', () => {
    const wildMarkup = render('one', hand, {
      topCard: { id: 'w1', color: null, kind: 'wild' },
    })
    const wild4Markup = render('one', hand, {
      topCard: { id: 'w4', color: null, kind: 'wild4' },
    })
    expect(wildMarkup).toContain('Top card: <strong>Wild</strong>')
    expect(wildMarkup).not.toContain('Wild Wild')
    expect(wild4Markup).toContain('Top card: <strong>Wild draw four</strong>')
    expect(wild4Markup).not.toContain('Wild Wild')
  })
})
