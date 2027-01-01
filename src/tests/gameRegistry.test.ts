import { describe, expect, it } from 'vitest'
import { categories, games } from '../games/registry'

const referenceGames = [
  'Quiz Show',
  'Four in a Row',
  'Word Rush',
  'Memory Match',
  'Doodle Dash',
  'Colour Clash',
  'Simon Says',
  'Category Crunch',
  'Fib Finder',
  'Dots and Boxes',
  'Noughts and Crosses',
  'Snakes and Ladders',
  'Snap!',
  'Make 21',
  'Battleships',
]

const originalGames = [
  'Bluff / Cheat',
  'Sneak Peek',
  'Bumper Blobs',
  'Hot Potato Meteor',
  'Bomb Pass',
  'Bomb Defuse',
  'Pass the Poison',
  'Mini-Golf Showdown',
  'Shape & Guess',
  'Ludo Blitz',
  'Tambola',
  'City Maharaja',
]

describe('shared game catalogue', () => {
  it('merges all reference games with the existing card game', () => {
    expect(games).toHaveLength(28)
    expect(games.map((game) => game.name)).toEqual(expect.arrayContaining([
      ...referenceGames,
      ...originalGames,
      'yUno',
    ]))
  })

  it('keeps the 28 built games playable under their own IDs and groups every entry', () => {
    expect(games.filter((game) => game.status === 'playable').map((game) => game.id))
      .toEqual([
        'battleships',
        'city-maharaja',
        'dots-and-boxes',
        'four-in-a-row',
        'ludo-blitz',
        'noughts-and-crosses',
        'snakes-and-ladders',
        'bluff-cheat',
        'make-21',
        'snap',
        'sneak-peek',
        'yuno',
        'doodle-dash',
        'shape-and-guess',
        'bomb-defuse',
        'bomb-pass',
        'bumper-blobs',
        'colour-clash',
        'fib-finder',
        'hot-potato-meteor',
        'mini-golf-showdown',
        'pass-the-poison',
        'quiz-show',
        'simon-says',
        'tambola',
        'memory-match',
        'category-crunch',
        'word-rush',
      ])
    expect(new Set(games.map((game) => game.id)).size).toBe(games.length)
    expect(games.filter((game) => game.status === 'coming-soon')).toHaveLength(0)
    expect(games.every((game) => categories.includes(game.category))).toBe(true)
    expect(games.every((game) => game.players.length > 0)).toBe(true)
    expect(games.find((game) => game.id === 'yuno')?.settings.map((setting) => setting.key)).toEqual(['matchFormat', 'turnSeconds'])
    expect(categories).toEqual(['Board', 'Card', 'Creative', 'Party', 'Puzzle', 'Word'])
    expect(games.map((game) => `${game.category}:${game.name}`)).toEqual([
      'Board:Battleships',
      'Board:City Maharaja',
      'Board:Dots and Boxes',
      'Board:Four in a Row',
      'Board:Ludo Blitz',
      'Board:Noughts and Crosses',
      'Board:Snakes and Ladders',
      'Card:Bluff / Cheat',
      'Card:Make 21',
      'Card:Snap!',
      'Card:Sneak Peek',
      'Card:yUno',
      'Creative:Doodle Dash',
      'Creative:Shape & Guess',
      'Party:Bomb Defuse',
      'Party:Bomb Pass',
      'Party:Bumper Blobs',
      'Party:Colour Clash',
      'Party:Fib Finder',
      'Party:Hot Potato Meteor',
      'Party:Mini-Golf Showdown',
      'Party:Pass the Poison',
      'Party:Quiz Show',
      'Party:Simon Says',
      'Party:Tambola',
      'Puzzle:Memory Match',
      'Word:Category Crunch',
      'Word:Word Rush',
    ])
  })
})
