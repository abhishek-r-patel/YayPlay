import { describe, expect, it } from 'vitest'
import { createRoomCode, normalizeCode, parseRoomQr, ROOM_ALPHABET } from '../platform/lib/roomCode'

describe('room codes', () => {
  it('generates six characters from the approved alphabet', () => {
    for (let i = 0; i < 100; i++) {
      const code = createRoomCode()
      expect(code).toHaveLength(6)
      expect([...code].every((character) => ROOM_ALPHABET.includes(character))).toBe(true)
    }
  })

  it('normalizes pasted codes', () => {
    expect(normalizeCode('ab0-i1l c-2d3e')).toBe('ABC2D3')
    expect(normalizeCode('🎉oOiIlL01')).toBe('')
    expect(normalizeCode('abcdefghj')).toBe('ABCDEF')
  })

  it('accepts a room QR only from the same app address', () => {
    const origin = 'https://party.example'
    expect(parseRoomQr(' https://party.example/join/abc234/ ', origin)).toEqual({ code: 'ABC234' })
    for (const value of [
      'not a URL', '/join/ABC234', 'javascript:alert(1)', 'https://user@party.example/join/ABC234',
      'https://party.example/join/ABC23', 'https://party.example/join/ABC2345',
      'https://party.example/join/ABO234', 'https://party.example/join/ABC234?extra=1',
      'https://party.example/join/ABC234#extra', 'https://party.example/join/%41BC234',
    ]) expect(parseRoomQr(value, origin)).toEqual({ error: 'invalid' })
    for (const value of ['https://other.example/join/ABC234', 'http://party.example/join/ABC234',
      'https://party.example:444/join/ABC234']) {
      expect(parseRoomQr(value, origin)).toEqual({ error: 'different-origin' })
    }
  })
})
