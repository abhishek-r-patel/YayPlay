import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RealtimeChannel } from '@supabase/supabase-js'

const supabase = vi.hoisted(() => ({ rpc: vi.fn(), removeChannel: vi.fn(async () => 'ok') }))
vi.mock('../platform/lib/supabase', () => ({ getSupabase: () => supabase, isLegacyRoomFallback: () => false }))

import { isFinalJoinError, leaveRoom } from '../platform/lib/clientRoom'
import { loadHostCheckpoint } from '../platform/lib/hostCheckpoint'
import { RECONNECT_GRACE_MS, Reconnector } from '../platform/lib/reconnector'
import { ChannelClosedError, CONNECT_PATIENCE_MS, subscribe } from '../platform/lib/realtime'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  supabase.rpc.mockReset()
})

describe('automatic reconnecting', () => {
  it('leaves a short break to the Realtime library', async () => {
    const attempt = vi.fn(async () => true)
    const reconnector = new Reconnector(attempt)
    reconnector.report(false)
    await vi.advanceTimersByTimeAsync(RECONNECT_GRACE_MS - 1)
    reconnector.report(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(attempt).not.toHaveBeenCalled()
  })

  it('keeps trying after failures, even if a half-open link looks healthy, and stops once connected', async () => {
    let calls = 0
    const reconnector: Reconnector = new Reconnector(async () => {
      calls++
      reconnector.report(true)
      return calls === 7
    })
    reconnector.report(false)
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(calls).toBe(7)
  })

  it('tries soon after the phone wakes instead of finishing a long wait', async () => {
    const attempt = vi.fn(async () => false)
    const reconnector = new Reconnector(attempt)
    reconnector.report(false)
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    const before = attempt.mock.calls.length
    reconnector.wake()
    await vi.advanceTimersByTimeAsync(3_000)
    expect(attempt.mock.calls.length).toBe(before + 1)
    reconnector.stop()
  })

  it('tries again when the seat is lost during an attempt', async () => {
    let calls = 0
    const reconnector: Reconnector = new Reconnector(async () => {
      if (++calls === 1) reconnector.now()
      return true
    })
    reconnector.now()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(calls).toBe(2)
  })
})

describe('joining on a weak connection', () => {
  function fakeChannel() {
    let report: (status: string, error?: Error) => void = () => {}
    return {
      channel: { subscribe: (callback: typeof report) => { report = callback } } as unknown as RealtimeChannel,
      report: (status: string, error?: Error) => report(status, error),
    }
  }

  it('waits through a failed first attempt', async () => {
    const { channel, report } = fakeChannel()
    const joined = subscribe(channel, undefined, CONNECT_PATIENCE_MS)
    report('TIMED_OUT')
    await vi.advanceTimersByTimeAsync(15_000)
    report('SUBSCRIBED')
    await expect(joined).resolves.toBeUndefined()
  })

  it('stops waiting when access is refused, the channel closes or patience runs out', async () => {
    const refused = fakeChannel()
    const first = subscribe(refused.channel, undefined, CONNECT_PATIENCE_MS)
    refused.report('CHANNEL_ERROR', new Error('Unauthorized: You do not have permissions to read from this Channel topic'))
    await expect(first).rejects.toThrow('Unauthorized')

    const closed = fakeChannel()
    const second = subscribe(closed.channel, undefined, CONNECT_PATIENCE_MS)
    closed.report('CLOSED')
    await expect(second).rejects.toBeInstanceOf(ChannelClosedError)

    const slow = expect(subscribe(fakeChannel().channel, undefined, CONNECT_PATIENCE_MS)).rejects.toThrow('too slow')
    await vi.advanceTimersByTimeAsync(CONNECT_PATIENCE_MS)
    await slow
  })
})

describe('keeping and leaving a seat', () => {
  it('only gives up on answers that trying again cannot change', () => {
    expect(isFinalJoinError(new Error('Room not found, expired or using another contract'))).toBe(true)
    expect(isFinalJoinError(new Error('You were removed from this room by the host'))).toBe(true)
    expect(isFinalJoinError(new Error('Failed to fetch'))).toBe(false)
    expect(isFinalJoinError(new Error('JWT expired'))).toBe(false)
  })

  it('leaves quietly on a database without the v22 call, but reports other failures', async () => {
    supabase.rpc.mockResolvedValueOnce({ error: { code: 'PGRST202', message: 'Could not find the function' } })
    await expect(leaveRoom('room')).resolves.toBeUndefined()
    supabase.rpc.mockResolvedValueOnce({ error: { code: 'P0001', message: 'Use the host player-seat controls' } })
    await expect(leaveRoom('room')).rejects.toThrow('host player-seat')
  })

  it('finds a lobby room after a host refresh, with or without the lock state', async () => {
    supabase.rpc.mockResolvedValueOnce({ data: { status: 'none', roomCode: 'ABC234', locked: true }, error: null })
    expect(await loadHostCheckpoint('room')).toEqual({ status: 'none', roomCode: 'ABC234', locked: true })
    supabase.rpc.mockResolvedValueOnce({ data: { status: 'none', roomCode: 'ABC234' }, error: null })
    expect(await loadHostCheckpoint('room')).toEqual({ status: 'none', roomCode: 'ABC234', locked: false })
  })
})
