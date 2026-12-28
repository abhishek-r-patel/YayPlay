import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../platform/lib/supabase', () => ({ getSupabase: () => ({ rpc: fake.rpc }) }))

import { createRecoveryCode, forgetParticipant, joinRoom, readParticipant } from '../platform/lib/clientRoom'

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
})
afterEach(() => {
  fake.rpc.mockReset()
  vi.unstubAllGlobals()
})

describe('saved participant', () => {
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
