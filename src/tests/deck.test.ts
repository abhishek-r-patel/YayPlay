import { describe, expect, it } from 'vitest'
import { createDeck, shuffle } from '../games/color-clash/deck'
import { COLORS } from '../games/color-clash/types'

describe('Color Clash deck', () => {
  it('contains the complete 108-card deck with unique IDs', () => {
    const deck = createDeck()
    expect(deck).toHaveLength(108)
    expect(new Set(deck.map((card) => card.id)).size).toBe(108)
    for (const color of COLORS) {
      const colored = deck.filter((card) => card.color === color)
      expect(colored).toHaveLength(25)
      expect(colored.filter((card) => card.kind === 'number' && card.value === 0)).toHaveLength(1)
      for (let value = 1; value <= 9; value++) {
        expect(colored.filter((card) => card.kind === 'number' && card.value === value)).toHaveLength(2)
      }
      for (const kind of ['skip', 'reverse', 'draw2']) {
        expect(colored.filter((card) => card.kind === kind)).toHaveLength(2)
      }
    }
    expect(deck.filter((card) => card.kind === 'wild' && card.color === null)).toHaveLength(4)
    expect(deck.filter((card) => card.kind === 'wild4' && card.color === null)).toHaveLength(4)
  })

  it('shuffles without changing or losing cards', () => {
    const original = createDeck()
    const result = shuffle(original)
    expect(result).not.toBe(original)
    expect(result.map((card) => card.id).sort()).toEqual(original.map((card) => card.id).sort())
  })
})
