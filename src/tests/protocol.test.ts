import { describe, expect, it } from 'vitest'
import { actionPayload, isSyncRequest, parseActionEnvelope, parseActionResult } from '../platform/lib/protocol'

describe('incoming game messages', () => {
  it('accepts a closed action and converts it to the game format', () => {
    const roomId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const actionId = crypto.randomUUID()
    const cardId = crypto.randomUUID()
    expect(parseActionEnvelope({
      v: 1, roomId, event: 'game:action', gameId, actionId, expectedVersion: 4,
      action: { type: 'PLAY_CARD', cardId, color: 'red' },
    }, roomId)).toEqual({ gameId, actionId, expectedVersion: 4, action: { type: 'play', cardId, color: 'red' } })
  })

  it('rejects forged room IDs, extra fields and invalid action shapes', () => {
    const roomId = crypto.randomUUID()
    const base = { v: 1, roomId, event: 'game:action', gameId: crypto.randomUUID(), actionId: crypto.randomUUID(), expectedVersion: 1 }
    expect(() => parseActionEnvelope({ ...base, action: { type: 'DRAW_CARD', cardId: crypto.randomUUID() } }, roomId)).toThrow('Invalid')
    expect(() => parseActionEnvelope({ ...base, action: { type: 'DRAW_CARD' } }, crypto.randomUUID())).toThrow('Invalid')
    expect(() => parseActionEnvelope({ ...base, actorId: crypto.randomUUID(), action: { type: 'DRAW_CARD' } }, roomId)).toThrow('Invalid')
    expect(isSyncRequest({ v: 1, roomId, event: 'room:sync_request' }, roomId)).toBe(true)
    expect(isSyncRequest({ v: 1, roomId, event: 'room:sync_request', extra: true }, roomId)).toBe(false)
  })

  it('round-trips outgoing actions and rejects invalid confirmations', () => {
    const roomId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const actionId = crypto.randomUUID()
    const payload = actionPayload(roomId, gameId, actionId, 5, { type: 'draw' })
    expect(parseActionEnvelope(payload, roomId).action).toEqual({ type: 'draw' })
    const result = {
      v: 1, roomId, event: 'room:action_result', gameId, actionId,
      status: 'accepted', version: 6, reason: null,
    }
    expect(parseActionResult(result, roomId, gameId).version).toBe(6)
    expect(() => parseActionResult({ ...result, reason: 'failed' }, roomId, gameId)).toThrow('Invalid')
    expect(() => parseActionResult(result, roomId, crypto.randomUUID())).toThrow('Invalid')
  })

  it('rejects negative, non-integer, and oversized action envelopes', () => {
    const roomId = crypto.randomUUID()
    const base = { v: 1, roomId, event: 'game:action', gameId: crypto.randomUUID(), actionId: crypto.randomUUID() }
    expect(() => parseActionEnvelope({ ...base, expectedVersion: -1, action: { type: 'DRAW_CARD' } }, roomId)).toThrow('Invalid')
    expect(() => parseActionEnvelope({ ...base, expectedVersion: 1.5, action: { type: 'DRAW_CARD' } }, roomId)).toThrow('Invalid')
    expect(() => parseActionEnvelope({ ...base, expectedVersion: 1, action: { type: 'PLAY_CARD', cardId: 'not-a-uuid' } }, roomId)).toThrow('Invalid')
    expect(() => parseActionEnvelope({ ...base, expectedVersion: 1, action: { type: 'CHOOSE_COLOR', color: 'purple' } }, roomId)).toThrow('Invalid')
  })

  it('rejects rejected action results missing a reason or exceeding length', () => {
    const roomId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const actionId = crypto.randomUUID()
    const base = { v: 1, roomId, event: 'room:action_result', gameId, actionId, status: 'rejected', version: 2 }
    expect(() => parseActionResult({ ...base, reason: '' }, roomId, gameId)).toThrow('Invalid')
    expect(() => parseActionResult({ ...base, reason: null }, roomId, gameId)).toThrow('Invalid')
    expect(() => parseActionResult({ ...base, reason: 'x'.repeat(201) }, roomId, gameId)).toThrow('Invalid')
    expect(parseActionResult({ ...base, reason: 'Out of turn' }, roomId, gameId).reason).toBe('Out of turn')
  })

  it('round-trips challenge, draw-choice and catch actions', () => {
    const roomId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const actionId = crypto.randomUUID()
    for (const action of [
      { type: 'catch' as const },
      { type: 'play-drawn' as const, color: 'blue' as const },
      { type: 'keep-drawn' as const },
      { type: 'challenge-draw-four' as const },
      { type: 'accept-draw-four' as const },
      { type: 'dismiss-challenge' as const },
      { type: 'choose-color' as const, color: 'green' as const },
    ]) {
      const payload = actionPayload(roomId, gameId, actionId, 1, action)
      expect(parseActionEnvelope(payload, roomId).action).toEqual(action)
    }
  })
})
