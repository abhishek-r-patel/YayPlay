import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../platform/lib/supabase', async (importOriginal) => ({
  ...await importOriginal<typeof import('../platform/lib/supabase')>(),
  getSupabase: () => ({ rpc: fake.rpc }),
}))

import { createRecoveryCode, forgetParticipant, isFinalJoinError, joinRoom, readParticipant, saveParticipant } from '../platform/lib/clientRoom'
import { joinDisplay } from '../platform/lib/clientDisplay'

beforeEach(() => {
  const values = new Map<string, string>()
  const storage: Storage = {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
  vi.stubGlobal('sessionStorage', storage)
  // Most cases cover the place-code path that remains behind the off switch.
  vi.stubEnv('VITE_CODELESS_RETURN_ENABLED', 'false')
})
afterEach(() => {
  fake.rpc.mockReset()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('saved participant', () => {
  it('joins without sending or saving a place code unless switched off', async () => {
    vi.stubEnv('VITE_CODELESS_RETURN_ENABLED', '')
    const playerId = crypto.randomUUID()
    fake.rpc.mockResolvedValueOnce({
      data: {
        id: crypto.randomUUID(), code: 'ABC234', contractVersion: 4, playerId,
        name: 'Alice', color: '#b71c1c', avatarId: '01-cat', role: 'player', requestedRole: 'player',
      }, error: null,
    })
    const result = await joinRoom({
      roomCode: 'ABC234', name: 'Alice', color: '#b71c1c', avatarId: '09-fox',
      role: 'player', playerId, recoveryCode: 'ABCD2345',
    })
    expect(fake.rpc).toHaveBeenCalledWith('yay_join_room_v23', {
      p_code: 'ABC234', p_name: 'Alice', p_color: '#b71c1c', p_role: 'player', p_avatar_id: '09-fox',
    })
    expect(result.participant).not.toHaveProperty('recoveryCode')
    expect(readParticipant()).not.toHaveProperty('recoveryCode')
    expect(sessionStorage.getItem('yayplay.participant')).not.toContain('ABCD2345')
  })

  it('removes an old saved code when reading an enabled seat', () => {
    const participant = {
      playerId: crypto.randomUUID(), name: 'Alice', color: '#b71c1c', avatarId: '01-cat' as const,
      roomCode: 'ABC234', recoveryCode: 'ABCD2345', contractVersion: 4 as const,
    }
    saveParticipant(participant)
    vi.stubEnv('VITE_CODELESS_RETURN_ENABLED', 'true')
    expect(readParticipant()).not.toHaveProperty('recoveryCode')
    expect(sessionStorage.getItem('yayplay.participant')).not.toContain('ABCD2345')
  })

  it('reports an unavailable new contract without falling back to code recovery', async () => {
    vi.stubEnv('VITE_CODELESS_RETURN_ENABLED', 'true')
    fake.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Missing function' } })
    await expect(joinRoom({
      roomCode: 'ABC234', name: 'Alice', color: '#b71c1c', avatarId: '01-cat',
      role: 'player', playerId: crypto.randomUUID(),
    })).rejects.toThrow('not ready for the new return feature')
    expect(fake.rpc).toHaveBeenCalledTimes(1)
    expect(isFinalJoinError(new Error('Your place moved to another phone'))).toBe(true)
  })

  it('saves the server-returned v4 avatar when a seat already exists', async () => {
    const playerId = crypto.randomUUID()
    const roomId = crypto.randomUUID()
    fake.rpc.mockResolvedValueOnce({
      data: {
        id: roomId, code: 'ABC234', contractVersion: 4, playerId,
        name: 'Alice', color: '#b71c1c', avatarId: '01-cat',
        role: 'player', requestedRole: 'player', recoveryCode: 'ABCD2345',
      },
      error: null,
    })
    const result = await joinRoom({
      roomCode: 'ABC234', name: 'Alice', color: '#b71c1c', avatarId: '09-fox',
      role: 'player', playerId, recoveryCode: 'ABCD2345', contractVersion: 4,
    })
    expect(result.participant.avatarId).toBe('01-cat')
    expect(readParticipant()?.recoveryCode).toBe('ABCD2345')
  })

  it('uses the legacy join RPC for saved contract-2 sessions', async () => {
    const playerId = crypto.randomUUID()
    fake.rpc.mockResolvedValueOnce({
      data: {
        id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2, playerId,
        name: 'Alice', color: '#b71c1c', role: 'player',
        requestedRole: 'player', recoveryCode: 'ABCD2345',
      },
      error: null,
    })

    await joinRoom({
      roomCode: 'ABC234', name: 'Alice', color: '#b71c1c', avatarId: '08-star',
      role: 'player', playerId, recoveryCode: 'ABCD2345', contractVersion: 2,
    })
    expect(fake.rpc).toHaveBeenCalledWith('yay_join_room_v3', expect.not.objectContaining({
      p_avatar_id: expect.anything(),
    }))
  })

  it('falls back from missing v4 room functions to legacy join and display contracts', async () => {
      const playerId = crypto.randomUUID()
      fake.rpc
        .mockResolvedValueOnce({
          data: null,
          error: { code: 'PGRST202', message: 'Could not find the function public.yay_join_room_v4' },
        })
        .mockResolvedValueOnce({
          data: {
            id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2, playerId,
            name: 'Alice', color: '#ff8d9c', role: 'player',
            requestedRole: 'player', recoveryCode: 'ABCD2345',
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: null,
          error: { code: 'PGRST202', message: 'Could not find the function public.yay_join_display_v4' },
        })
        .mockResolvedValueOnce({
          data: {
            id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2, playerId,
            name: 'Shared display', color: '#00A492', displayOnly: true,
            role: 'spectator', requestedRole: 'spectator',
          },
          error: null,
        })
      const joined = await joinRoom({
        roomCode: 'ABC234', name: 'Alice', color: '#ff8d9c', avatarId: '09-fox',
        role: 'player', playerId, recoveryCode: 'ABCD2345',
      })
      const display = await joinDisplay('ABC234', playerId)
      expect(joined.room.contractVersion).toBe(2)
      expect(display.room.contractVersion).toBe(2)
      expect(display.participant.avatarId).toBe('08-star')
      expect(fake.rpc.mock.calls.map(([name]) => name)).toEqual([
        'yay_join_room_v4', 'yay_join_room_v3', 'yay_join_display_v4', 'yay_join_display',
      ])
  })

  it('reads a valid saved session and removes it only on request', () => {
    const saved = {
      playerId: crypto.randomUUID(), name: 'Alice', color: '#b71c1c',
      avatarId: '08-star', roomCode: 'ABC234',
    }
    sessionStorage.setItem('yayplay.participant', JSON.stringify(saved))
    expect(readParticipant()).toEqual({ ...saved, recoveryCode: null, contractVersion: 2 })
    forgetParticipant()
    expect(readParticipant()).toBeNull()
  })

  it('reports corrupt and invalid saved sessions instead of inventing a participant', () => {
    sessionStorage.setItem('yayplay.participant', '{')
    expect(readParticipant).toThrow('saved session is invalid')
    sessionStorage.setItem('yayplay.participant', JSON.stringify({
      playerId: crypto.randomUUID(), name: ' ', color: '#b71c1c', roomCode: 'ABC234',
    }))
    expect(readParticipant).toThrow('saved session is invalid')
  })

  it('creates and validates private eight-character recovery codes', () => {
    const code = createRecoveryCode()
    expect(code).toHaveLength(8)
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/)
    const saved = {
      playerId: crypto.randomUUID(), name: 'Alice', color: '#b71c1c', avatarId: '01-cat',
      roomCode: 'ABC234', recoveryCode: code,
    }
    sessionStorage.setItem('yayplay.participant', JSON.stringify(saved))
    expect(readParticipant()).toEqual({ ...saved, contractVersion: 2 })
    sessionStorage.setItem('yayplay.participant', JSON.stringify({ ...saved, recoveryCode: 'short' }))
    expect(readParticipant).toThrow('recovery details are invalid')
  })
})
