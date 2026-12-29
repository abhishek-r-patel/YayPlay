import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import HostView from '../games/yuno/HostView'
import type { PublicGame } from '../games/yuno/types'

const game: PublicGame = {
  gameId: 'game', version: 1, round: 1, dealer: 0, matchFormat: 'classic-500', finishedOrder: [],
  phase: 'turn', current: 0,
  direction: 1, activeColor: 'red', players: [
    { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
    { id: 'two', name: 'Sam', color: '#0d47a1', connected: false },
    { id: 'three', name: 'Lee', color: '#1b5e20', connected: true },
  ],
  eligiblePlayerIds: ['one', 'two', 'three'], scores: { one: 0, two: 0, three: 0 },
  dqPlayerIds: [], counts: { one: 3, two: 5, three: 5 },
  topCard: { id: 'card', color: 'red', kind: 'number', value: 4 },
  drawCount: 90, challengePlayerId: null, challengeDeadline: null,
  drawnCardPlayable: false, lastCardPlayerId: null,
  roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
  turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
}

describe('yUno TV view', () => {
  it('renders a widescreen turn stage, score chips and icon-only connection states without hands', () => {
    const markup = renderToStaticMarkup(<HostView game={game} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(markup).toContain('class="host-game host-game-active"')
    expect(markup).toContain('Previous')
    expect(markup).toContain('Next')
    expect(markup).toContain('<h1>Alex</h1>')
    expect(markup).toContain('5 cards')
    expect(markup).toContain('aria-label="Disconnected"')
    expect(markup).toContain('0 pts')
    expect(markup).not.toContain('Player 1')
  })

  it('shows cumulative point standings between rounds', () => {
    const finished: PublicGame = {
      ...game, phase: 'round-ended', roundWinnerId: 'one', roundPoints: 80,
      scores: { one: 180, two: 100, three: 100 },
    }
    const markup = renderToStaticMarkup(<HostView game={finished} onEnd={() => {}} onBackToLobby={() => {}} onNextRound={() => {}} />)
    expect(markup).toContain('ROUND 1 COMPLETE')
    expect(markup).toContain('Alex')
    expect(markup).toContain('earns 80 points')
    expect(markup).toContain('Next round')
  })

  it('uses compact result headings and a prominent ranked standings panel', () => {
    const finished: PublicGame = {
      ...game, phase: 'round-ended', roundWinnerId: 'one', roundPoints: 80,
      scores: { one: 180, two: 100, three: 100 },
    }
    const markup = renderToStaticMarkup(<HostView game={finished} onEnd={() => {}} onBackToLobby={() => {}} onNextRound={() => {}} />)
    expect(markup).toContain('class="podium-title"')
    expect(markup).toContain('class="round-standings"')
    expect(markup).toContain('Alex wins the round!')
    expect(markup).toContain('ROUND 1 COMPLETE')
  })

  it('renders an urgent countdown above the active turn board', () => {
    const timed: PublicGame = {
      ...game, turnDurationMs: 30_000, turnDeadline: Date.now() + 9_000,
    }
    const markup = renderToStaticMarkup(<HostView game={timed} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(markup).toContain('class="turn-countdown ')
    expect(markup).toContain('<span>TURN</span>')
  })

  it('disables game transitions while the host is disconnected or busy', () => {
    const finished: PublicGame = {
      ...game, phase: 'round-ended', roundWinnerId: 'one', roundPoints: 80,
    }
    const markup = renderToStaticMarkup(<HostView game={finished} connected={false} transitioning
      onEnd={() => {}} onBackToLobby={() => {}} onNextRound={() => {}} />)
    expect(markup).toContain('Starting…')
    expect(markup).toContain('disabled=""')
  })

  it('shows compact room code and rules button, and can hide duplicate theme control', () => {
    const markup = renderToStaticMarkup(<HostView game={game} roomCode="K7M4P9"
      showThemeControl={false} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(markup).toContain('K7M4P9')
    expect(markup).toContain('How to play yUno')
    expect(markup).not.toContain('theme-control')
  })

  it('uses format-accurate headings for quick-game and full-podium finishes', () => {
    const quick: PublicGame = {
      ...game, matchFormat: 'quick-game', phase: 'finished', winnerId: 'one',
      scores: { one: 42, two: 0, three: 0 },
    }
    const quickMarkup = renderToStaticMarkup(<HostView game={quick} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(quickMarkup).toContain('Alex wins the match!')
    expect(quickMarkup).not.toContain('reaches 500')

    const podium: PublicGame = {
      ...game, matchFormat: 'full-podium', phase: 'finished', winnerId: 'one',
      finishedOrder: ['one', 'two', 'three'], scores: { one: 2, two: 1, three: 0 },
    }
    const podiumMarkup = renderToStaticMarkup(<HostView game={podium} onEnd={() => {}} onBackToLobby={() => {}} />)
    expect(podiumMarkup).toContain('Alex wins 1st place!')
    expect(podiumMarkup).not.toContain('reaches 500')
  })
})
