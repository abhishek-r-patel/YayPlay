import { afterEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../platform/lib/supabase', async (importOriginal) => ({
  ...await importOriginal<typeof import('../platform/lib/supabase')>(),
  getSupabase: () => ({ rpc: fake.rpc }),
}))

import { createHostRoom, parseMembers, reserveRoomCode, settleMatch, settleTeamMatch } from '../platform/lib/hostRoom'

afterEach(() => fake.rpc.mockReset())

describe('match settlement', () => {
  const settle = (winner: string | null) => settleMatch('r', 'm', winner, [], 'f', false, 'standard', 'chess')

  it('uses v14 only for results without a winner', async () => {
    fake.rpc.mockResolvedValue({ data: null, error: null })
    await settle(null)
    await settle('p1')
    expect(fake.rpc.mock.calls.map(([name]) => name)).toEqual(['yay_settle_match_v14', 'yay_settle_match_v9'])
  })

  it('records a team result through v17 and explains when it is missing', async () => {
    fake.rpc.mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'missing' } })
    await settleTeamMatch('r', 'm', 'bomb-defuse', false, [], 'f')
    expect(fake.rpc.mock.calls[0]).toEqual(['yay_settle_team_match_v17', expect.objectContaining({ p_team_won: false })])
    await expect(settleTeamMatch('r', 'm', 'bomb-defuse', true, [], 'f')).rejects.toThrow('latest database update')
  })

  it('explains that a draw needs the database update when v14 is missing', async () => {
    fake.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'missing' } })
    await expect(settle(null)).rejects.toThrow('latest database update')
  })
})

describe('host room reservation', () => {
  it('falls back to v2 room creation when v4 is not installed', async () => {
    const id = crypto.randomUUID()
    const hostUserId = crypto.randomUUID()
    fake.rpc
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST202', message: 'Could not find the function public.yay_create_room_v4' },
      })
      .mockImplementationOnce(async (_name: string, args: { p_code: string }) => ({
        data: { id, code: args.p_code, contractVersion: 2, hostUserId, hostPlayerId: null },
        error: null,
      }))
    const room = await createHostRoom()
    expect(room.contractVersion).toBe(2)
    expect(fake.rpc.mock.calls.map(([name]) => name)).toEqual(['yay_create_room_v4', 'yay_create_room_v2'])
  })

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
        id: member.id, name: member.name, color: member.color, avatarId: '08-star',
        role: 'player', requestedRole: 'player', connected: true,
      }])
      const recovered = {
        ...member,
        recoveredFrom: crypto.randomUUID(),
        recoveryLineage: [crypto.randomUUID()],
        disqualified: false,
      }
      expect(parseMembers([recovered])[0]).toMatchObject({
        recoveredFrom: recovered.recoveredFrom,
        recoveryLineage: recovered.recoveryLineage,
      })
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

  it('requires a confirmed v2 host identity and optional host seat', async () => {
    const id = crypto.randomUUID()
    const hostUserId = crypto.randomUUID()
    const reserve = vi.fn().mockResolvedValue({
      data: { id, code: 'ABC234', hostUserId, hostPlayerId: hostUserId },
      error: null,
    })
    await expect(reserveRoomCode(reserve, () => 'ABC234', 2, 'Alex')).resolves.toEqual({
      id, code: 'ABC234', contractVersion: 2, hostUserId, hostPlayerId: hostUserId,
    })
    await expect(reserveRoomCode(vi.fn().mockResolvedValue({
      data: { id, code: 'ABC234', hostUserId, hostPlayerId: undefined }, error: null,
    }), () => 'ABC234', 2, 'Alex')).rejects.toThrow('host seat')
  })
})
