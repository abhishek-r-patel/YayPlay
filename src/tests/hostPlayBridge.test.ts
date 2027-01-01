import { describe, expect, it } from 'vitest'
import {
  applyHostPlayMessage,
  applyHostPlayStale,
  HOST_PLAY_STALE_MS,
  hostPlayChannelName,
  hostPlayPath,
  initialHostPlayState,
  readHostPlayKey,
} from '../platform/lib/hostPlayBridge'
import type { HostPlaySnapshot } from '../platform/lib/hostPlayBridge'
import type { SeatClaim } from '../platform/lib/seatClaims'

function makeSnapshot(overrides: Partial<HostPlaySnapshot> = {}): HostPlaySnapshot {
  return {
    roomCode: 'ABC234',
    connected: true,
    localPlayerId: 'p1',
    localPending: false,
    lastError: null,
    game: null,
    localHand: null,
    genericGame: null,
    genericLocalPrivate: null,
    ...overrides,
  }
}

describe('hostPlayBridge state machine', () => {
  it('preserves waiting requests across snapshots and clears them when the host is lost', () => {
    const claim: SeatClaim = {
      id: '00000000-0000-4000-8000-000000000020',
      playerId: '00000000-0000-4000-8000-000000000002',
      name: 'Rose', color: '#b71c1c', avatarId: '01-cat',
      roomCode: 'ABC234', status: 'pending', expiresAt: 180000,
    }
    let view = applyHostPlayMessage(initialHostPlayState(), {
      type: 'seat-requests', roomCode: 'ABC234', claims: [claim], busy: false, notice: null,
    }, 'ABC234', 1000).state
    view = applyHostPlayMessage(view, { type: 'state', snapshot: makeSnapshot() }, 'ABC234', 1001).state
    expect(view.seatRequests).toEqual([claim])
    expect(applyHostPlayStale(view, 1002 + HOST_PLAY_STALE_MS).seatRequests).toEqual([])
    expect(applyHostPlayMessage(view, { type: 'closed', roomCode: 'ABC234' }, 'ABC234', 1003).state.seatRequests).toEqual([])
    expect(applyHostPlayMessage(view, {
      type: 'seat-requests', roomCode: 'ABC234', claims: [{ ...claim, status: 'expired' }],
      busy: false, notice: null,
    }, 'ABC234', 1004).state.error).toContain('invalid player return message')
  })

  it('uses a private channel key carried in the player-tab link', () => {
    const url = new URL(hostPlayPath('abc234', 'secret'), 'https://yayplay.test')
    expect(readHostPlayKey(url.hash)).toBe('secret')
    expect(readHostPlayKey('')).toBeNull()
    expect(hostPlayChannelName('abc234', 'secret')).not.toBe(hostPlayChannelName('abc234', 'other'))
  })
  it('clears snapshot on timeout and requests a fresh snapshot when heartbeat resumes', () => {
    let view = initialHostPlayState()
    const res1 = applyHostPlayMessage(view, { type: 'state', snapshot: makeSnapshot() }, 'ABC234', 1000)
    expect(res1.requestSnapshot).toBe(false)
    expect(res1.state.snapshot?.roomCode).toBe('ABC234')

    // Not stale yet
    view = applyHostPlayStale(res1.state, 1000 + HOST_PLAY_STALE_MS)
    expect(view.closed).toBe(false)
    expect(view.snapshot).not.toBeNull()

    // Stale after threshold -> controls removed
    view = applyHostPlayStale(view, 1000 + HOST_PLAY_STALE_MS + 1)
    expect(view.closed).toBe(true)
    expect(view.snapshot).toBeNull()

    // Resumed heartbeat requests fresh snapshot automatically
    const res2 = applyHostPlayMessage(
      view,
      { type: 'heartbeat', roomCode: 'ABC234', ts: 20000 },
      'ABC234',
      20000,
    )
    expect(res2.state.closed).toBe(false)
    expect(res2.requestSnapshot).toBe(true)
  })

  it('clears connection warnings on reconnect but preserves action rejections', () => {
    let view = applyHostPlayMessage(
      initialHostPlayState(),
      { type: 'state', snapshot: makeSnapshot({ connected: false }) },
      'ABC234',
      100,
    ).state

    view = applyHostPlayMessage(
      view,
      { type: 'error', roomCode: 'ABC234', message: 'The room connection was interrupted.' },
      'ABC234',
      200,
    ).state
    expect(view.error).toBe('The room connection was interrupted.')

    // Reconnecting clears connection warning
    view = applyHostPlayMessage(
      view,
      { type: 'state', snapshot: makeSnapshot({ connected: true, lastError: null }) },
      'ABC234',
      300,
    ).state
    expect(view.error).toBeNull()

    // Action rejection survives unrelated state updates
    view = applyHostPlayMessage(
      view,
      { type: 'error', roomCode: 'ABC234', message: 'It is not your turn.' },
      'ABC234',
      400,
    ).state
    view = applyHostPlayMessage(
      view,
      { type: 'state', snapshot: makeSnapshot({ connected: true, lastError: null }) },
      'ABC234',
      500,
    ).state
    expect(view.error).toBe('It is not your turn.')

    // Explicit closed clears snapshot and error
    view = applyHostPlayMessage(view, { type: 'closed', roomCode: 'ABC234' }, 'ABC234', 600).state
    expect(view.closed).toBe(true)
    expect(view.snapshot).toBeNull()
    expect(view.error).toBeNull()
  })

  it('ignores messages for other rooms', () => {
    const view = initialHostPlayState()
    const res = applyHostPlayMessage(
      view,
      { type: 'error', roomCode: 'ZZZ999', message: 'Wrong room' },
      'ABC234',
      100,
    )
    expect(res.state).toEqual(view)
    expect(res.requestSnapshot).toBe(false)
  })
})
