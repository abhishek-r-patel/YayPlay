import { afterEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => {
  class FakeChannel {
    handlers = new Map<string, (event: { payload: unknown }) => void>()
    constructor(public topic: string) {}
    on(type: string, filter: { event: string }, callback: (event: { payload: unknown }) => void) {
      this.handlers.set(`${type}:${filter.event}`, callback)
      return this
    }
    presenceState() { return {} }
    emit(event: string, payload: unknown) { this.handlers.get(`broadcast:${event}`)?.({ payload }) }
  }
  return {
    FakeChannel, channels: new Map<string, FakeChannel>(),
    sent: [] as Array<{ topic: string; event: string; payload: unknown }>,
    members: [] as Array<{ id: string; name: string; color: string; role: 'player'; requestedRole: 'player'; connected: boolean }>,
    gameId: '',
  }
})

vi.mock('../platform/lib/hostRoom', () => ({
  fetchMembers: async () => structuredClone(fake.members),
  heartbeat: async () => {},
  setPresence: async (_room: string, id: string, connected: boolean) => {
    const member = fake.members.find((entry) => entry.id === id)
    if (member) member.connected = connected
  },
  startRoomGame: async () => fake.gameId,
  returnToLobby: async () => {},
  closeRoom: async () => {},
}))

vi.mock('../platform/lib/realtime', async (importOriginal) => {
  const original = await importOriginal<typeof import('../platform/lib/realtime')>()
  return {
    ...original,
    channel: (topic: string) => {
      const channel = new fake.FakeChannel(topic)
      fake.channels.set(topic, channel)
      return channel
    },
    subscribe: async (_channel: unknown, status?: (connected: boolean) => void) => status?.(true),
    broadcast: async (target: InstanceType<typeof fake.FakeChannel>, event: string, payload: unknown) => {
      original.validatePayloadSize(payload)
      fake.sent.push({ topic: target.topic, event, payload: structuredClone(payload) })
    },
  }
})

vi.mock('../platform/lib/supabase', () => ({
  getSupabase: () => ({ removeChannel: async () => 'ok' }),
}))

import { HostSession } from '../platform/lib/hostSession'

afterEach(() => {
  vi.unstubAllGlobals()
  fake.channels.clear()
  fake.sent.length = 0
  fake.members.length = 0
})

describe('authoritative host session', () => {
  it('does not start timers when the host closes during connection', async () => {
    vi.stubGlobal('window', globalThis)
    const timer = vi.spyOn(globalThis, 'setInterval')
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    let closing: Promise<void> | undefined
    const host = new HostSession(room, {
      onUpdate: (status) => { if (status.connected) closing = host.disconnect(false) },
      onError: () => {},
    })
    try {
      await expect(host.connect()).rejects.toThrow('The room was closed.')
      await closing
      expect(timer).not.toHaveBeenCalled()
    } finally {
      timer.mockRestore()
      await host.disconnect(false)
    }
  })

  it('sends hands only to their owners and does not apply an action retry twice', async () => {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
    )
    const errors: string[] = []
    const host = new HostSession(room, { onUpdate: () => {}, onError: (error) => errors.push(error) })
    try {
      await host.connect()
      host.start(null)
      await vi.waitFor(() => expect(fake.sent.some((item) => item.event === 'game:public_state')).toBe(true))
      const publicMessage = fake.sent.find((item) => item.event === 'game:public_state')?.payload
      expect(publicMessage).toBeDefined()
      if (typeof publicMessage !== 'object' || publicMessage === null || !('state' in publicMessage) ||
          typeof publicMessage.state !== 'object' || publicMessage.state === null ||
          !('current' in publicMessage.state) || typeof publicMessage.state.current !== 'number' ||
          !('version' in publicMessage.state) || typeof publicMessage.state.version !== 'number') throw new Error('Missing game state')
      expect(publicMessage.state).not.toHaveProperty('hands')
      const hands = fake.sent.filter((item) => item.event === 'game:private_hand')
      expect(hands).toHaveLength(2)
      for (const hand of hands) {
        if (typeof hand.payload !== 'object' || hand.payload === null ||
            !('playerId' in hand.payload) || typeof hand.payload.playerId !== 'string') throw new Error('Missing hand owner')
        expect(hand.topic).toContain(`:out:${hand.payload.playerId}:${fake.gameId}`)
      }
      const actor = fake.members[publicMessage.state.current]!
      const actionId = crypto.randomUUID()
      const action = {
        v: 1, roomId: room.id, event: 'game:action', gameId: fake.gameId, actionId,
        expectedVersion: publicMessage.state.version, action: { type: 'DRAW_CARD' },
      }
      const input = fake.channels.get(`room:${room.code}:${room.id}:in:${actor.id}`)!
      input.emit('game:action', action)
      await vi.waitFor(() => expect(fake.sent.filter((item) => item.event === 'room:action_result')).toHaveLength(1))
      input.emit('game:action', action)
      await vi.waitFor(() => expect(fake.sent.filter((item) => item.event === 'room:action_result')).toHaveLength(2))
      const results = fake.sent.filter((item) => item.event === 'room:action_result')
      expect(results[0]!.payload).toEqual(results[1]!.payload)
      const last = fake.sent.filter((item) => item.event === 'game:public_state').at(-1)?.payload
      expect(last).toMatchObject({ state: { version: publicMessage.state.version + 1 } })
      expect(errors).toEqual([])
    } finally {
      await host.disconnect(false)
    }
  })
})
