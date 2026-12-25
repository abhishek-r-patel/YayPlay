import { describe, expect, it } from 'vitest'
import { ingressTopic, privateTopic, roomTopic, validatePayloadSize } from '../platform/lib/realtime'

describe('private room messages', () => {
  it('scopes topics to the room, participant and game', () => {
    const room = { code: 'ABC234', id: crypto.randomUUID() }
    const playerId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    expect(ingressTopic(room, playerId)).toBe(`${roomTopic(room)}:in:${playerId}`)
    expect(privateTopic(room, playerId, gameId)).toBe(`${roomTopic(room)}:out:${playerId}:${gameId}`)
    expect(() => privateTopic(room, 'bad:id', gameId)).toThrow('Invalid')
  })

  it('rejects messages over the UTF-8 byte budget and unserializable payloads', () => {
    expect(() => validatePayloadSize({ text: 'a'.repeat(100) })).not.toThrow()
    expect(() => validatePayloadSize({ text: '😀'.repeat(2100) })).toThrow('too large')
    const circular: { self?: unknown } = {}
    circular.self = circular
    expect(() => validatePayloadSize(circular)).toThrow('cannot be serialized')
  })
})
