import { describe, expect, it } from 'vitest'
import { createDeck } from '../games/yuno/deck'
import { decodeHand, encodeHand } from '../games/yuno/wire'

describe('private hand encoding', () => {
  it('round-trips every card and keeps a worst-case message under 8 KiB', () => {
    const cards = createDeck()
    const playable = cards.map((card) => card.id)
    const encoded = encodeHand(cards, playable)
    expect(decodeHand(encoded)).toEqual({ cards, playableCardIds: playable })
    const payload = {
      v: 1, event: 'game:private_hand', roomId: crypto.randomUUID(), gameId: crypto.randomUUID(),
      playerId: crypto.randomUUID(), version: 1000000000, cards: encoded,
      drawnCardId: null, challengeReveal: null,
    }
    expect(new TextEncoder().encode(JSON.stringify(payload)).length).toBeLessThanOrEqual(8192)
  })

  it('rejects duplicate IDs, malformed cards and playable IDs outside the hand', () => {
    const cards = createDeck()
    expect(() => encodeHand([cards[0]!, cards[0]!], [])).toThrow('Duplicate')
    expect(() => encodeHand([cards[0]!], [crypto.randomUUID()])).toThrow('playable')
    expect(() => decodeHand([[crypto.randomUUID(), 'rX', true]])).toThrow('Invalid private hand')
  })
})
