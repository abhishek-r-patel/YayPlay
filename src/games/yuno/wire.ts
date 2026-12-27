import type { Card, Color } from './types'

type CompactCard = [id: string, value: string, playable: boolean]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const colorCodes: Record<Color, string> = { red: 'r', blue: 'b', green: 'g', yellow: 'y' }
const colors: Record<string, Color> = { r: 'red', b: 'blue', g: 'green', y: 'yellow' }

function cardCode(card: Card): string {
  if (!UUID.test(card.id)) throw new Error('Invalid card ID.')
  if (card.kind === 'wild' || card.kind === 'wild4') {
    if (card.color !== null || card.value !== undefined) throw new Error('Invalid wild card.')
    return card.kind === 'wild' ? 'w' : 'f'
  }
  if (card.color === null) throw new Error('Invalid colored card.')
  const color = colorCodes[card.color]
  if (!color) throw new Error('Invalid card color.')
  if (card.kind === 'number') {
    if (!Number.isInteger(card.value) || card.value === undefined || card.value < 0 || card.value > 9) {
      throw new Error('Invalid number card.')
    }
    return `${color}${card.value}`
  }
  if (card.value !== undefined) throw new Error('Invalid action card.')
  const action = { skip: 's', reverse: 'r', draw2: 'd' }[card.kind]
  if (!action) throw new Error('Invalid action card.')
  return `${color}${action}`
}

export function encodeHand(cards: Card[], playableCardIds: string[]): CompactCard[] {
  if (cards.length > 108) throw new Error('Invalid hand size.')
  const playable = new Set(playableCardIds)
  const ids = new Set<string>()
  const encoded = cards.map((card): CompactCard => {
    if (ids.has(card.id)) throw new Error('Duplicate card ID.')
    ids.add(card.id)
    return [card.id, cardCode(card), playable.has(card.id)]
  })
  if (playable.size !== playableCardIds.length || [...playable].some((id) => !ids.has(id))) {
    throw new Error('Invalid playable cards.')
  }
  return encoded
}

export function decodeHand(value: unknown): { cards: Card[]; playableCardIds: string[] } {
  if (!Array.isArray(value) || value.length > 108) throw new Error('Invalid private hand.')
  const ids = new Set<string>()
  const cards: Card[] = []
  const playableCardIds: string[] = []
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 3 ||
        typeof entry[0] !== 'string' || !UUID.test(entry[0]) ||
        typeof entry[1] !== 'string' || typeof entry[2] !== 'boolean' || ids.has(entry[0])) {
      throw new Error('Invalid private hand.')
    }
    const [id, code, playable] = entry
    ids.add(id)
    let card: Card
    if (code === 'w' || code === 'f') {
      card = { id, color: null, kind: code === 'w' ? 'wild' : 'wild4' }
    } else {
      const color = colors[code[0] ?? '']
      const face = code[1]
      if (!color || code.length !== 2 || !face) throw new Error('Invalid private hand.')
      if (/^[0-9]$/.test(face)) card = { id, color, kind: 'number', value: Number(face) }
      else if (face === 's') card = { id, color, kind: 'skip' }
      else if (face === 'r') card = { id, color, kind: 'reverse' }
      else if (face === 'd') card = { id, color, kind: 'draw2' }
      else throw new Error('Invalid private hand.')
    }
    cards.push(card)
    if (playable) playableCardIds.push(id)
  }
  return { cards, playableCardIds }
}
