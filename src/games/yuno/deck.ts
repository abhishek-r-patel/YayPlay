import { COLORS } from './types'
import type { Card } from './types'

export function createDeck(): Card[] {
  const cards: Card[] = []
  const add = (card: Omit<Card, 'id'>) => cards.push({ ...card, id: crypto.randomUUID() })
  for (const color of COLORS) {
    add({ color, kind: 'number', value: 0 })
    for (let value = 1; value <= 9; value++) {
      add({ color, kind: 'number', value })
      add({ color, kind: 'number', value })
    }
    for (const kind of ['skip', 'reverse', 'draw2'] as const) {
      add({ color, kind })
      add({ color, kind })
    }
  }
  for (let i = 0; i < 4; i++) {
    add({ color: null, kind: 'wild' })
    add({ color: null, kind: 'wild4' })
  }
  return cards
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const random = new Uint32Array(1)
    const max = Math.floor(0x100000000 / (i + 1)) * (i + 1)
    do crypto.getRandomValues(random); while (random[0]! >= max)
    const j = random[0]! % (i + 1)
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}
