import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()

vi.mock('../platform/lib/supabase', () => ({
  getSupabase: () => ({ rpc }),
  isLegacyRoomFallback: () => false,
}))

import { approveDisplayPairing, kickMember, setRoomLock } from '../platform/lib/hostRoom'
import { checkDisplayPairing, createDisplayPairing } from '../platform/lib/clientDisplay'

describe('moderation and display pairing RPC helpers', () => {
  beforeEach(() => {
    rpc.mockReset()
  })

  it('calls yay_set_room_lock_v5 with room id and lock state', async () => {
    rpc.mockResolvedValueOnce({ error: null })
    await setRoomLock('00000000-0000-0000-0000-000000000001', true)
    expect(rpc).toHaveBeenCalledWith('yay_set_room_lock_v5', {
      p_room_id: '00000000-0000-0000-0000-000000000001',
      p_locked: true,
    })
  })

  it('calls yay_kick_member_v5 with room id and member id', async () => {
    rpc.mockResolvedValueOnce({ error: null })
    await kickMember('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002')
    expect(rpc).toHaveBeenCalledWith('yay_kick_member_v5', {
      p_room_id: '00000000-0000-0000-0000-000000000001',
      p_member_id: '00000000-0000-0000-0000-000000000002',
    })
  })

  it('creates, approves, and checks display pairings', async () => {
    rpc.mockResolvedValueOnce({
      data: { pairCode: 'ABCDEF', expiresAt: 1700000000000 },
      error: null,
    })
    const created = await createDisplayPairing('ABCDEF')
    expect(created.pairCode).toBe('ABCDEF')

    rpc.mockResolvedValueOnce({
      data: { paired: true, pairCode: 'ABCDEF', displayUserId: '00000000-0000-0000-0000-000000000003' },
      error: null,
    })
    const approved = await approveDisplayPairing('00000000-0000-0000-0000-000000000001', 'abcdef')
    expect(approved.pairCode).toBe('ABCDEF')

    rpc.mockResolvedValueOnce({
      data: {
        status: 'approved',
        roomId: '00000000-0000-0000-0000-000000000001',
        roomCode: 'XYZ789',
        contractVersion: 4,
      },
      error: null,
    })
    const checked = await checkDisplayPairing('ABCDEF')
    expect(checked).toEqual({
      status: 'approved',
      roomId: '00000000-0000-0000-0000-000000000001',
      roomCode: 'XYZ789',
      contractVersion: 4,
    })
  })

  it('rejects invalid pairing codes before calling the RPC', async () => {
    await expect(approveDisplayPairing('00000000-0000-0000-0000-000000000001', '12')).rejects.toThrow(/6-character/)
    expect(rpc).not.toHaveBeenCalled()
  })
})
