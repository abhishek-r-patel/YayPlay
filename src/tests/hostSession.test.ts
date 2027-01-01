import { afterEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => {
  class FakeChannel {
    handlers = new Map<string, (event: { payload: unknown }) => void>()
    constructor(public topic: string) {}
    on(type: string, filter: { event: string }, callback: (event: { payload: unknown }) => void) {
      this.handlers.set(`${type}:${filter.event}`, callback)
      return this
    }
    present = false
    presenceState(): Record<string, unknown> { return this.present ? { phone: [] } : {} }
    sync(present: boolean) {
      this.present = present
      this.handlers.get('presence:sync')?.({ payload: null })
    }
    emit(event: string, payload: unknown) { this.handlers.get(`broadcast:${event}`)?.({ payload }) }
  }
  return {
    FakeChannel, channels: new Map<string, FakeChannel>(),
    reports: new Map<string, (connected: boolean, error?: Error) => void>(),
    sent: [] as Array<{ topic: string; event: string; payload: unknown }>,
    members: [] as Array<{
      id: string; name: string; color: string; avatarId?: '01-cat' | '02-dog' | '08-star'; role: 'player' | 'spectator';
      requestedRole: 'player' | 'spectator'; connected: boolean; displayOnly?: boolean
    }>,
    gameId: '',
    gameStarts: 0,
    published: [] as boolean[],
    saved: [] as Array<Record<string, unknown>>,
    settled: [] as unknown[][],
  }
})

vi.mock('../platform/lib/hostRoom', () => ({
  fetchMembers: async () => structuredClone(fake.members),
  heartbeat: async () => {},
  setPresence: async (_room: string, id: string, connected: boolean) => {
    const member = fake.members.find((entry) => entry.id === id)
    if (member) member.connected = connected
  },
  startRoomGame: async () => {
    fake.gameStarts += 1
    return {
      gameId: fake.gameId,
      roster: fake.members.filter((member) => member.role === 'player' && member.connected).map((member) => ({
        userId: member.id, participantId: crypto.randomUUID(),
      })),
    }
  },
  fetchRoomStandings: async () => [],
  settleMatch: async (...args: unknown[]) => { fake.settled.push(args) },
  setMatchPublish: async (_room: string, _match: string, publish: boolean) => {
    fake.published.push(publish)
  },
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
    subscribe: async (target: { topic: string }, status?: (connected: boolean, error?: Error) => void) => {
      if (status) fake.reports.set(target.topic, status)
      status?.(true)
    },
    broadcast: async (target: InstanceType<typeof fake.FakeChannel>, event: string, payload: unknown) => {
      original.validatePayloadSize(payload)
      fake.sent.push({ topic: target.topic, event, payload: structuredClone(payload) })
    },
  }
})

vi.mock('../platform/lib/supabase', () => ({
  getSupabase: () => ({
    removeChannel: async () => 'ok',
    rpc: async (name: string, args: { p_payload?: unknown }) => {
      if (name === 'yay_save_checkpoint_v6') fake.saved.push(JSON.parse(JSON.stringify(args.p_payload)))
      return { data: { saved: true, hostGeneration: 1, version: 1 }, error: null }
    },
  }),
}))

import { HostSession } from '../platform/lib/hostSession'
import type { HostStatus } from '../platform/lib/hostSession'
import { ChannelClosedError } from '../platform/lib/realtime'
import { isValidCheckpointPayload } from '../platform/lib/hostCheckpoint'
import type { HostCheckpointPayload } from '../platform/lib/hostCheckpoint'
import type { GameState } from '../games/yuno/types'
import * as rules from '../games/yuno/logic'

afterEach(() => {
  vi.unstubAllGlobals()
  fake.channels.clear()
  fake.reports.clear()
  fake.sent.length = 0
  fake.members.length = 0
  fake.gameStarts = 0
  fake.published = []
  fake.saved.length = 0
  fake.settled.length = 0
})

describe('away players and resume', () => {
  async function startFourInARow() {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', avatarId: '02-dog', role: 'player', requestedRole: 'player', connected: true },
    )
    const statuses: HostStatus[] = []
    const errors: string[] = []
    const listeners = { onUpdate: (status: HostStatus) => statuses.push(status), onError: (error: string) => errors.push(error) }
    const host = new HostSession(room, listeners)
    await host.connect()
    host.start('four-in-a-row', { turnSeconds: 'off' })
    await vi.waitFor(() => expect(fake.saved).toHaveLength(1))
    return { room, host, listeners, statuses, errors }
  }
  const data = (status: HostStatus | undefined) => status?.genericGame?.data as { current: number }

  it('lets the host skip a disconnected player, and nobody else', async () => {
    const { host, statuses } = await startFourInARow()
    try {
      expect(statuses.at(-1)?.skippable).toEqual([])
      fake.members[0]!.connected = false
      host.requestSync()
      await vi.waitFor(() => expect(statuses.at(-1)?.skippable).toEqual([{ id: fake.members[0]!.id, name: 'Alex' }]))
      host.skipPlayer(fake.members[1]!.id)
      host.skipPlayer(fake.members[0]!.id)
      await vi.waitFor(() => expect(data(statuses.at(-1)).current).toBe(1))
      expect(statuses.at(-1)?.skippable).toEqual([])
    } finally {
      await host.disconnect(false)
    }
  })

  it('skips on its own only after a minute away', async () => {
    const { host, statuses } = await startFourInARow()
    const realNow = Date.now.bind(Date)
    let offset = 0
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset)
    try {
      fake.members[0]!.connected = false
      host.requestSync()
      await vi.waitFor(() => expect(statuses.at(-1)?.skippable).toHaveLength(1))
      await new Promise((resolve) => setTimeout(resolve, 400))
      offset = 50_000
      await new Promise((resolve) => setTimeout(resolve, 400))
      expect(data(statuses.at(-1)).current).toBe(0)
      offset = 61_000
      await vi.waitFor(() => expect(data(statuses.at(-1)).current).toBe(1))
    } finally {
      clock.mockRestore()
      await host.disconnect(false)
    }
  })

  it('marks a returning player as back even when rejoining already marked them connected', async () => {
    const { room, host, statuses } = await startFourInARow()
    const member = fake.members[0]!
    const phone = fake.channels.get(`room:${room.code}:${room.id}:in:${member.id}`)!
    const seat = () => statuses.at(-1)?.genericGame?.players.find((player) => player.id === member.id)
    try {
      phone.sync(false)
      await vi.waitFor(() => expect(seat()?.connected).toBe(false))
      member.connected = true
      phone.sync(true)
      await vi.waitFor(() => expect(seat()?.connected).toBe(true))
    } finally {
      await host.disconnect(false)
    }
  })

  it('refreshes the saved time while a match waits without a new move', async () => {
    const { host } = await startFourInARow()
    const realNow = Date.now.bind(Date)
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + 11_000)
    try {
      await vi.waitFor(() => expect(fake.saved).toHaveLength(2))
      expect(Number(fake.saved[1]!.savedAt) - Number(fake.saved[0]!.savedAt)).toBeGreaterThan(9000)
    } finally {
      clock.mockRestore()
      await host.disconnect(false)
    }
  })

  it('sends the time left instead of trusting each phone\'s clock, and final places at the end', async () => {
    const { host, statuses } = await startFourInARow()
    try {
      expect(statuses.at(-1)?.genericGame?.remainingMs).toBeUndefined()
      host.lobby()
      await vi.waitFor(() => expect(statuses.at(-1)?.genericGame).toBeNull())
      fake.gameId = crypto.randomUUID()
      host.start('four-in-a-row', { turnSeconds: '30' })
      await vi.waitFor(() => expect(statuses.at(-1)?.genericGame?.remainingMs).toBeGreaterThan(25_000))
      const [first, second] = fake.members
      for (const [id, col] of [[first, 0], [second, 1], [first, 0], [second, 1], [first, 0], [second, 1], [first, 0]] as const) {
        const version = statuses.at(-1)!.genericGame!.version
        fake.channels.get([...fake.channels.keys()].find((topic) => topic.includes(id!.id) && !topic.includes(fake.gameId))!)!
          .emit('game:action', {
            v: 1, roomId: host['room'].id, event: 'game:action', gameId: fake.gameId, actionId: crypto.randomUUID(), expectedVersion: version,
            action: { type: 'GAME_ACTION', gameKey: 'four-in-a-row', payload: { type: 'drop', col } },
          })
        await vi.waitFor(() => expect(statuses.at(-1)!.genericGame!.version).toBeGreaterThan(version))
      }
      const sent = fake.sent.filter(({ event }) => event === 'game:public_state').at(-1)!.payload as { state: { places: number[] } }
      expect(sent.state.places).toEqual([1, 2])
    } finally {
      await host.disconnect(false)
    }
  })

  it('plays the same game again with the same settings, even after the host page was refreshed', async () => {
    const { room, host, listeners, statuses } = await startFourInARow()
    await host.disconnect(false)
    const resumed = new HostSession(room, listeners)
    await resumed.connect({ payload: fake.saved[0] as unknown as HostCheckpointPayload, generation: 2 })
    try {
      expect(statuses.at(-1)?.canReplay).toBe(true)
      fake.gameId = crypto.randomUUID()
      resumed.playAgain()
      resumed.playAgain()
      await vi.waitFor(() => expect(statuses.at(-1)?.genericGame?.gameId).toBe(fake.gameId))
      expect(statuses.at(-1)?.genericGame?.gameKey).toBe('four-in-a-row')
      expect(statuses.at(-1)?.genericGame?.turnDeadline).toBeNull()
      expect(fake.gameStarts).toBe(2)
    } finally {
      await resumed.disconnect(false)
    }
  })

  it('resumes a saved match in a new host session and can still record the result', async () => {
    const { room, host, listeners, statuses, errors } = await startFourInARow()
    await host.disconnect(false)
    const payload = fake.saved[0] as unknown as HostCheckpointPayload
    expect(isValidCheckpointPayload(payload)).toBe(true)
    const resumed = new HostSession(room, listeners)
    try {
      await resumed.connect({ payload, generation: 2 })
      await vi.waitFor(() => expect(statuses.at(-1)?.genericGame?.gameId).toBe(fake.gameId))
      const [alex, sam] = fake.members
      const inbound = (id: string) => fake.channels.get(`room:${room.code}:${room.id}:in:${id}`)!
      for (const [turn, column] of [0, 1, 0, 1, 0, 1, 0].entries()) {
        const version = statuses.at(-1)!.genericGame!.version
        inbound((turn % 2 === 0 ? alex! : sam!).id).emit('game:action', {
          v: 1, roomId: room.id, event: 'game:action', gameId: fake.gameId, actionId: crypto.randomUUID(),
          expectedVersion: version,
          action: { type: 'GAME_ACTION', gameKey: 'four-in-a-row', payload: { type: 'drop', col: column } },
        })
        await vi.waitFor(() => expect(statuses.at(-1)!.genericGame!.version).toBeGreaterThan(version))
      }
      await vi.waitFor(() => expect(fake.settled).toHaveLength(1))
      expect(errors).toEqual([])
    } finally {
      await resumed.disconnect(false)
    }
  })
})

describe('keeping the room after a break', () => {
  const lobbyRevisions = () => fake.sent.filter((item) => item.event === 'room:lobby_state')
    .map((item) => (item.payload as { revision: number }).revision)
  const player = (name: string) => ({
    id: crypto.randomUUID(), name, color: '#b71c1c', avatarId: '01-cat' as const,
    role: 'player' as const, requestedRole: 'player' as const, connected: true,
  })
  const quiet = { onUpdate: () => {}, onError: () => {} }

  it('sends lobby updates that phones accept after the host page is refreshed', async () => {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.members.push(player('Alex'))
    const before = new HostSession(room, quiet)
    await before.connect()
    before.requestSync()
    await vi.waitFor(() => expect(lobbyRevisions().length).toBeGreaterThan(1))
    await before.disconnect(false)
    const highest = Math.max(...lobbyRevisions())
    fake.sent.length = 0
    await new Promise((resolve) => setTimeout(resolve, 5))
    const after = new HostSession(room, quiet)
    try {
      await after.connect()
      expect(lobbyRevisions().at(-1)).toBeGreaterThan(highest)
    } finally {
      await after.disconnect(false)
    }
  })

  it('moves a running match into a new session when the link is rebuilt', async () => {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    fake.members.push(player('Alex'), player('Sam'))
    const old = new HostSession(room, quiet)
    await old.connect()
    expect(old.matchPayload()).toBeNull()
    old.start('four-in-a-row', { turnSeconds: 'off' })
    await vi.waitFor(() => expect(old.matchPayload()?.gameId).toBe(fake.gameId))
    const payload = old.matchPayload()!
    await old.disconnect(false)
    fake.sent.length = 0
    const statuses: HostStatus[] = []
    const rebuilt = new HostSession(room, { ...quiet, onUpdate: (status) => statuses.push(status) })
    try {
      await rebuilt.connect({ payload, generation: old.generation })
      expect(statuses.at(-1)?.genericGame?.gameId).toBe(fake.gameId)
      const announced = fake.sent.filter((item) => item.event === 'room:lobby_state')
      expect(announced.length).toBeGreaterThan(0)
      expect(announced.every((item) => (item.payload as { gameId: string | null }).gameId === fake.gameId)).toBe(true)
    } finally {
      await rebuilt.disconnect(false)
    }
  })

  it('reopens one player\'s closed channel and stays connected meanwhile', async () => {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.members.push(player('Alex'))
    const statuses: HostStatus[] = []
    const errors: string[] = []
    const host = new HostSession(room, { onUpdate: (status) => statuses.push(status), onError: (error) => errors.push(error) })
    try {
      await host.connect()
      const topic = `room:${room.code}:${room.id}:in:${fake.members[0]!.id}`
      const first = fake.channels.get(topic)
      fake.reports.get(topic)!(false, new ChannelClosedError('closed'))
      expect(statuses.at(-1)?.connected).toBe(true)
      host.requestSync()
      await vi.waitFor(() => expect(fake.channels.get(topic)).not.toBe(first))
      expect(errors).toEqual([])
    } finally {
      await host.disconnect(false)
    }
  })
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
    const originalStart = rules.startGame
    const start = vi.spyOn(rules, 'startGame').mockImplementation((players, options) => {
      for (let attempt = 0; attempt < 100; attempt++) {
        const state = originalStart(players, options)
        if (state.discard[0]?.kind === 'number' && state.phase === 'turn') return state
      }
      throw new Error('Could not create a neutral opening card for the host session test.')
    })
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', avatarId: '02-dog', role: 'player', requestedRole: 'player', connected: true },
    )
    const errors: string[] = []
    const host = new HostSession(room, { onUpdate: () => {}, onError: (error) => errors.push(error) })
    try {
      await host.connect()
      host.start('yuno', { turnSeconds: 'off' })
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
      const nextVersion = publicMessage.state.version + 1
      await vi.waitFor(() => {
        const last = fake.sent.filter((item) => item.event === 'game:public_state').at(-1)?.payload
        expect(last).toMatchObject({ state: { version: nextVersion } })
      })
      expect(errors).toEqual([])
    } finally {
      start.mockRestore()
      await host.disconnect(false)
    }
  })

  it('keeps a playing host hand local and routes it through the same authority', async () => {
    vi.stubGlobal('window', globalThis)
    const hostUserId = crypto.randomUUID()
    const other = crypto.randomUUID()
    const room = { id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2 as const, hostUserId, hostPlayerId: hostUserId }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: hostUserId, name: 'Host', color: '#b71c1c', avatarId: '08-star', role: 'player', requestedRole: 'player', connected: true },
      { id: other, name: 'Sam', color: '#0d47a1', avatarId: '02-dog', role: 'player', requestedRole: 'player', connected: true },
    )
    const statuses: Array<{ localPlayerId: string | null; handSize: number }> = []
    const host = new HostSession(room, {
      onUpdate: (status) => statuses.push({ localPlayerId: status.localPlayerId, handSize: status.localHand?.cards.length ?? 0 }),
      onError: () => {},
    })

    try {
      await host.connect()
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(statuses.some((status) => status.handSize >= 7)).toBe(true))
      const hands = fake.sent.filter((item) => item.event === 'game:private_hand')
      expect(hands).toHaveLength(1)
      expect(hands[0]!.topic).toContain(`:out:${other}:`)
      expect(fake.channels.has(`room:${room.code}:${room.id}:in:${hostUserId}`)).toBe(false)
      expect(statuses.at(-1)?.localPlayerId).toBe(hostUserId)
    } finally {
      await host.disconnect(false)
    }
  })

  it('keeps a host-only TV out of the private player seat', async () => {
    vi.stubGlobal('window', globalThis)
    const hostUserId = crypto.randomUUID()
    const room = {
      id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2 as const,
      hostUserId,
    }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
    )
    const statuses: Array<{ localPlayerId: string | null; localHand: boolean }> = []
    const host = new HostSession(room, {
      onUpdate: (status) => statuses.push({
        localPlayerId: status.localPlayerId,
        localHand: status.localHand !== null,
      }),
      onError: () => {},
    })

    try {
      await host.connect()
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(fake.sent.some((item) => item.event === 'game:public_state')).toBe(true))
      expect(statuses.at(-1)).toEqual({ localPlayerId: null, localHand: false })
      expect(fake.sent.filter((item) => item.event === 'game:private_hand')).toHaveLength(2)
      expect(fake.sent.some((item) => item.topic.includes(`:out:${hostUserId}:`))).toBe(false)
    } finally {
      await host.disconnect(false)
    }
  })

  it('does not carry a playing host seat into a later host-only room', async () => {
    vi.stubGlobal('window', globalThis)
    const hostUserId = crypto.randomUUID()
    const other = crypto.randomUUID()
    fake.gameId = crypto.randomUUID()
    const playingRoom = {
      id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2 as const,
      hostUserId, hostPlayerId: hostUserId,
    }
    fake.members.push(
      { id: hostUserId, name: 'Host', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: other, name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
    )
    const playingStatuses: string[] = []
    const playing = new HostSession(playingRoom, {
      onUpdate: (status) => { if (status.localPlayerId) playingStatuses.push(status.localPlayerId) },
      onError: () => {},
    })

    try {
      await playing.connect()
      playing.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(playingStatuses).toContain(hostUserId))
    } finally {
      await playing.disconnect(true)
    }

    fake.members.length = 0
    fake.sent.length = 0
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
    )
    fake.gameId = crypto.randomUUID()
    const hostOnlyRoom = {
      id: crypto.randomUUID(), code: 'DEF567', contractVersion: 2 as const,
      hostUserId,
    }
    const hostOnlyStatuses: Array<{ localPlayerId: string | null; localHand: boolean }> = []
    const hostOnly = new HostSession(hostOnlyRoom, {
      onUpdate: (status) => hostOnlyStatuses.push({
        localPlayerId: status.localPlayerId,
        localHand: status.localHand !== null,
      }),
      onError: () => {},
    })

    try {
      await hostOnly.connect()
      hostOnly.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(fake.sent.some((item) => item.event === 'game:public_state')).toBe(true))
      expect(hostOnlyStatuses.at(-1)).toEqual({ localPlayerId: null, localHand: false })
      expect(fake.sent.some((item) => item.topic.includes(`:out:${hostUserId}:`))).toBe(false)
    } finally {
      await hostOnly.disconnect(false)
    }
  })

  it('advances only once when Next round is clicked twice', async () => {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
    )
    const errors: string[] = []
    const transitions: boolean[] = []
    const host = new HostSession(room, {
      onUpdate: (status) => transitions.push(status.transitioning),
      onError: (error) => errors.push(error),
    })
    try {
      await host.connect()
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(fake.sent.some((entry) => entry.event === 'game:public_state')).toBe(true))
      const authority = Reflect.get(host, 'authority') as {
        snapshot: () => GameState
        replace: (state: GameState) => void
      }
      const roundEnded = structuredClone(authority.snapshot())
      roundEnded.phase = 'round-ended'
      roundEnded.roundWinnerId = roundEnded.players[0]!.id
      roundEnded.roundPoints = 25
      authority.replace(roundEnded)
      host.nextRound()
      host.nextRound()
      await vi.waitFor(() => expect(authority.snapshot().round).toBe(2))
      expect(authority.snapshot().phase).not.toBe('round-ended')
      expect(transitions).toContain(true)
      expect(errors).toEqual([])
    } finally {
      await host.disconnect(false)
    }
  })

  it('ignores a duplicate Start while the first start is pending', async () => {
    vi.stubGlobal('window', globalThis)
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
    )
    const host = new HostSession({ id: crypto.randomUUID(), code: 'ABC234' }, {
      onUpdate: () => {},
      onError: () => {},
    })
    try {
      await host.connect()
      host.start('yuno', { turnSeconds: 'off' }, false)
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(fake.gameStarts).toBe(1))
      await vi.waitFor(() => expect(fake.published).toEqual([false]))
    } finally {
      await host.disconnect(false)
    }
  })

  it('starts without a disconnected player still waiting in the lobby', async () => {
    vi.stubGlobal('window', globalThis)
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Kai', color: '#1b5e20', role: 'player', requestedRole: 'player', connected: false },
    )
    const errors: string[] = []
    const host = new HostSession({ id: crypto.randomUUID(), code: 'ABC234' }, {
      onUpdate: () => {},
      onError: (error) => errors.push(error),
    })
    try {
      await host.connect()
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(fake.sent.filter((item) => item.event === 'game:private_hand')).toHaveLength(2))
      expect(errors).toEqual([])
    } finally {
      await host.disconnect(false)
    }
  })

  it('sends only the public picture for a drawing batch', async () => {
    vi.stubGlobal('window', globalThis)
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    for (const name of ['Alex', 'Sam', 'Kai']) {
      fake.members.push({ id: crypto.randomUUID(), name, color: '#b71c1c', avatarId: '01-cat', role: 'player', requestedRole: 'player', connected: true })
    }
    const errors: string[] = []
    const host = new HostSession(room, { onUpdate: () => {}, onError: (error) => errors.push(error) })
    try {
      await host.connect()
      host.start('doodle-dash', {})
      await vi.waitFor(() => expect(fake.sent.some((item) => item.event === 'game:public_state')).toBe(true))
      const artist = fake.members[0]!
      const input = fake.channels.get(`room:${room.code}:${room.id}:in:${artist.id}`)!
      const send = (payload: Record<string, unknown>) => input.emit('game:action', {
        v: 1, roomId: room.id, event: 'game:action', gameId: fake.gameId, actionId: crypto.randomUUID(), expectedVersion: 0,
        action: { type: 'GAME_ACTION', gameKey: 'doodle-dash', payload: { turn: 0, ...payload } },
      })
      send({ type: 'choose', index: 0 })
      await vi.waitFor(() => expect(fake.sent.some((item) => item.event === 'room:action_result')).toBe(true))
      await new Promise((resolve) => setTimeout(resolve, 20))
      fake.sent.length = 0
      send({ type: 'draw', ops: [{ op: 'line', id: 1, color: 0, width: 1, points: btoa('\x01\x02') }] })
      await vi.waitFor(() => expect(fake.sent.length).toBeGreaterThan(0))
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(fake.sent.map((item) => item.event)).toEqual(['game:public_state'])
      expect(fake.sent[0]!.payload).toMatchObject({ state: { data: { art: [[0, 1, btoa('\x01\x02')]] } } })
      expect(errors).toEqual([])
    } finally {
      await host.disconnect(false)
    }
  })

  it('uses a separate display channel and never opens a display action or hand topic', async () => {
    vi.stubGlobal('window', globalThis)
    const displayId = crypto.randomUUID()
    const room = { id: crypto.randomUUID(), code: 'ABC234', contractVersion: 2 as const }
    fake.gameId = crypto.randomUUID()
    fake.members.push(
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', role: 'player', requestedRole: 'player', connected: true },
      { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', role: 'player', requestedRole: 'player', connected: true },
      { id: displayId, name: 'Shared display', color: '#00A492', role: 'spectator', requestedRole: 'spectator', connected: true, displayOnly: true },
    )
    const host = new HostSession(room, { onUpdate: () => {}, onError: () => {} })
    try {
      await host.connect()
      const display = fake.channels.get(`room:${room.code}:${room.id}:display:${displayId}`)
      expect(display).toBeDefined()
      expect(display?.handlers.has('broadcast:game:action')).toBe(false)
      expect(fake.channels.has(`room:${room.code}:${room.id}:in:${displayId}`)).toBe(false)
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => expect(fake.sent.filter((item) => item.event === 'game:private_hand')).toHaveLength(2))
      expect(fake.sent.some((item) => item.topic.includes(`:out:${displayId}:`))).toBe(false)
    } finally {
      await host.disconnect(false)
    }
  })
})
