import { describe, expect, it, vi } from 'vitest'
import { parseMembers, reserveRoomCode } from '../platform/lib/hostRoom'

describe('host room reservation', () => {
  it('retries a collision with a fresh code', async () => {
    const id = crypto.randomUUID()
    const nextCode = vi.fn().mockReturnValueOnce('ABC234').mockReturnValueOnce('DEF567')
    const reserve = vi.fn()
      .mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'collision' } })
      .mockResolvedValueOnce({ data: { id, code: 'DEF567' }, error: null })
    await expect(reserveRoomCode(reserve, nextCode)).resolves.toEqual({ id, code: 'DEF567' })
    expect(reserve.mock.calls).toEqual([['ABC234'], ['DEF567']])
  })

  describe('host membership validation', () => {
    it('accepts a server member and rejects duplicate or malformed identities', () => {
      const member = {
        id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c',
        role: 'player', requestedRole: 'player', connected: true, queueOrder: null,
      }
      expect(parseMembers([member])).toEqual([{
        id: member.id, name: member.name, color: member.color,
        role: 'player', requestedRole: 'player', connected: true,
      }])
      expect(() => parseMembers([member, member])).toThrow('invalid member list')
      expect(() => parseMembers([{ ...member, connected: 'true' }])).toThrow('invalid member list')
      expect(() => parseMembers([{ ...member, name: '   ' }])).toThrow('invalid member list')
      expect(() => parseMembers(Array.from({ length: 31 }, () => member))).toThrow('invalid member list')
    })
  })

  it('stops after ten collisions and reports other failures without retrying', async () => {
    const collide = vi.fn().mockResolvedValue({ data: null, error: { code: '23505', message: 'collision' } })
    await expect(reserveRoomCode(collide, () => 'ABC234')).rejects.toThrow('ten attempts')
    expect(collide).toHaveBeenCalledTimes(10)
    const fail = vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'Access denied' } })
    await expect(reserveRoomCode(fail, () => 'ABC234')).rejects.toThrow('Access denied')
    expect(fail).toHaveBeenCalledTimes(1)
  })

  it('rejects a malformed or mismatched server response', async () => {
    const reserve = vi.fn().mockResolvedValue({ data: { id: crypto.randomUUID(), code: 'DEF567' }, error: null })
    await expect(reserveRoomCode(reserve, () => 'ABC234')).rejects.toThrow('invalid room')
  })
})
