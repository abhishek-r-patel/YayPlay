import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type BroadcastHandler = (message: { payload: unknown }) => void

const handlersByTopic = new Map<string, Map<string, BroadcastHandler>>()
const removedChannels: unknown[] = []

function makeChannel(topic: string) {
  const events = new Map<string, BroadcastHandler>()
  handlersByTopic.set(topic, events)
  const ch = {
    topic,
    on: (_kind: string, filter: { event: string }, cb: BroadcastHandler) => {
      events.set(filter.event, cb)
      return ch
    },
    subscribe: (cb: (status: string) => void) => {
      cb('SUBSCRIBED')
      return ch
    },
    track: vi.fn(async () => 'ok'),
    send: vi.fn(async () => 'ok'),
  }
  return ch
}

vi.mock('../platform/lib/supabase', () => ({
  getSupabase: () => ({
    channel: (topic: string) => makeChannel(topic),
    removeChannel: vi.fn(async (ch: unknown) => {
      removedChannels.push(ch)
      return 'ok'
    }),
    rpc: vi.fn(async () => ({ data: true, error: null })),
  }),
  isLegacyRoomFallback: () => false,
}))

import { DisplaySession } from '../platform/lib/displaySession'

describe('DisplaySession moderation handling', () => {
  beforeEach(() => {
    handlersByTopic.clear()
    removedChannels.length = 0
    vi.stubGlobal('window', {
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
      setTimeout: vi.fn(() => 2),
      clearTimeout: vi.fn(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('expires and disconnects when room:member_removed targets this display', async () => {
    const roomId = '00000000-0000-0000-0000-000000000001'
    const displayId = '00000000-0000-0000-0000-000000000099'
    const onUpdate = vi.fn()
    const onError = vi.fn()

    const session = new DisplaySession({
      room: { id: roomId, code: 'ABC234', contractVersion: 4 },
      participant: {
        playerId: displayId,
        name: 'Shared display',
        color: '#00A492',
        avatarId: '08-star',
        roomCode: 'ABC234',
      },
      role: 'spectator',
      requestedRole: 'spectator',
    }, { onUpdate, onError })

    await session.connect()
    const publicHandlers = handlersByTopic.get(`room:ABC234:${roomId}`)
    expect(publicHandlers?.has('room:member_removed')).toBe(true)

    // Unrelated member removal is ignored
    publicHandlers?.get('room:member_removed')?.({
      payload: { roomId, memberId: '00000000-0000-0000-0000-000000000002' },
    })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(onError).not.toHaveBeenCalled()

    // Targeting this display expires and disconnects
    publicHandlers?.get('room:member_removed')?.({
      payload: { roomId, memberId: displayId },
    })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(onError).toHaveBeenCalledWith('This display was removed from the room by the host.')
    expect(onUpdate.mock.calls.some(([status]) => status.expired === true)).toBe(true)
    expect(removedChannels).toHaveLength(3)
  })
})
