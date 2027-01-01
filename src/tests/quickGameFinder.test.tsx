import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { games } from '../games/registry'
import { matchesGameFinder, QuickGameFinder } from '../platform/components/lobby/QuickGameFinder'

describe('QuickGameFinder', () => {
  const playable = games.filter((game) => game.status === 'playable')

  it('never matches coming-soon games', () => {
    const matched = games.filter((game) => matchesGameFinder(game, 'any', 'any', false))
    expect(matched.length).toBe(playable.length)
    expect(matched.every((game) => game.status === 'playable')).toBe(true)
  })

  it('filters by player range, duration, and kids mode', () => {
    const twoPlayerQuick = playable.filter((game) => matchesGameFinder(game, '2', '5', false))
    expect(twoPlayerQuick.some((game) => game.id === 'noughts-and-crosses')).toBe(true)
    expect(twoPlayerQuick.every((game) => game.players.startsWith('2') || game.players.startsWith('1'))).toBe(true)

    const kidsGames = playable.filter((game) => matchesGameFinder(game, 'any', 'any', true))
    expect(kidsGames.map((game) => game.id).sort()).toEqual([
      'category-crunch',
      'colour-clash',
      'doodle-dash',
      'fib-finder',
      'quiz-show',
      'shape-and-guess',
      'word-rush',
    ])

    const largeGroup = playable.filter((game) => matchesGameFinder(game, '9-10', 'any', false))
    expect(largeGroup.map((game) => game.id)).toEqual(['yuno', 'tambola'])
  })

  it('renders accessible filter controls and playable match status', () => {
    const markup = renderToStaticMarkup(<QuickGameFinder />)
    expect(markup).toContain('Not sure what to play?')
    expect(markup).toContain('Kids mode available')
    expect(markup).toContain(`${playable.length} playable games match.`)
  })
})
