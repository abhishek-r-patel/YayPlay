import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()

vi.mock('../platform/lib/supabase', () => ({
  getSupabase: () => ({ rpc }),
}))

import {
  claimHostGeneration,
  clearHostCheckpoint,
  clearHostRoomHint,
  isValidCheckpointPayload,
  loadHostCheckpoint,
  readHostRoomHint,
  rebuildDeadline,
  remainingMsFromDeadline,
  saveHostCheckpoint,
  saveHostRoomHint,
} from '../platform/lib/hostCheckpoint'

const validPayload = {
  schemaVersion: 1 as const,
  gameId: '00000000-0000-0000-0000-000000000010',
  round: 2,
  phase: 'turn',
  turnRemainingMs: 14000,
  challengeRemainingMs: null,
  snapshot: { activeColor: 'teal' },
}

describe('host checkpoints (P09)', () => {
  beforeEach(() => {
    rpc.mockReset()
    const store = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('saves, reads, and clears the per-tab host room hint', () => {
    expect(readHostRoomHint()).toBeNull()
    saveHostRoomHint({ id: 'room-1', code: 'ABCDEF' })
    expect(readHostRoomHint()).toEqual({ id: 'room-1', code: 'ABCDEF' })
    clearHostRoomHint()
    expect(readHostRoomHint()).toBeNull()
  })

  it('reconstructs deadlines from remaining durations without negative values', () => {
    expect(remainingMsFromDeadline(15000, 10000)).toBe(5000)
    expect(remainingMsFromDeadline(8000, 10000)).toBe(0)
    expect(remainingMsFromDeadline(null, 10000)).toBeNull()
    expect(rebuildDeadline(5000, 20000)).toBe(25000)
    expect(rebuildDeadline(null, 20000)).toBeNull()
  })

  it('validates checkpoint payload shape strictly', () => {
    expect(isValidCheckpointPayload(validPayload)).toBe(true)
    expect(isValidCheckpointPayload({ ...validPayload, schemaVersion: 2 })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, round: 0 })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, round: 1.5 })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, gameId: '' })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, turnRemainingMs: -10 })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, turnRemainingMs: Number.NaN })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, challengeRemainingMs: Number.POSITIVE_INFINITY })).toBe(false)
    expect(isValidCheckpointPayload({ ...validPayload, snapshot: [] })).toBe(false)
    expect(isValidCheckpointPayload(null)).toBe(false)
  })

  it('ignores corrupt or malformed host room hints in sessionStorage', () => {
    sessionStorage.setItem('yayplay.hostRoom', '{corrupt')
    expect(readHostRoomHint()).toBeNull()
    sessionStorage.setItem('yayplay.hostRoom', JSON.stringify({ id: 'room-1', code: 'SHORT' }))
    expect(readHostRoomHint()).toBeNull()
    sessionStorage.setItem('yayplay.hostRoom', JSON.stringify({ id: 123, code: 'ABCDEF' }))
    expect(readHostRoomHint()).toBeNull()
  })

  it('rejects invalid server responses for load and claim checkpoint RPCs', async () => {
    rpc.mockResolvedValueOnce({ data: { status: 'found', roomId: 'r1', roomCode: 'ABCDEF', hostGeneration: 1, version: 1, updatedAt: 100, payload: { schemaVersion: 99 } }, error: null })
    await expect(loadHostCheckpoint('r1')).rejects.toThrow(/invalid or incompatible/)

    rpc.mockResolvedValueOnce({ data: { hostGeneration: 0 }, error: null })
    await expect(claimHostGeneration('r1')).rejects.toThrow(/invalid host generation/)
  })

  it('calls v6 save, load, claim, and clear RPCs', async () => {
    rpc.mockResolvedValueOnce({ data: { saved: true, hostGeneration: 1, version: 4 }, error: null })
    expect(await saveHostCheckpoint('r1', 1, 4, validPayload)).toEqual({ hostGeneration: 1, version: 4 })

    rpc.mockResolvedValueOnce({
      data: {
        status: 'found',
        roomId: 'r1',
        roomCode: 'ABCDEF',
        hostGeneration: 1,
        version: 4,
        payload: validPayload,
        updatedAt: 1700000000000,
      },
      error: null,
    })
    const loaded = await loadHostCheckpoint('r1')
    expect(loaded.status).toBe('found')

    rpc.mockResolvedValueOnce({ data: { hostGeneration: 2 }, error: null })
    expect(await claimHostGeneration('r1')).toBe(2)

    rpc.mockResolvedValueOnce({ error: null })
    await clearHostCheckpoint('r1')
    expect(rpc).toHaveBeenLastCalledWith('yay_clear_checkpoint_v6', { p_room_id: 'r1' })
  })
})
