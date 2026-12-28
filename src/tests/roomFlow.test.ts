import { afterEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => {
  type Listener = (payload: { payload: unknown }) => void
  class Channel {
    handlers = new Map<string, Listener | (() => void)>()
    subscribed = false
    tracked = false
    constructor(public topic: string) {}
    on(type: string, filter: { event: string }, callback: Listener | (() => void)) {
      this.handlers.set(`${type}:${filter.event}`, callback)
      return this
    }
    presenceState() {
      return channels.some((entry) => entry.topic === this.topic && entry.subscribed && entry.tracked)
        ? { player: [{}] } : {}
    }
    async track() {
      this.tracked = true
      notifyPresence(this.topic)
      return 'ok'
    }
  }
  const channels: Channel[] = []
  function notifyPresence(topic: string) {
    for (const entry of channels.filter((item) => item.topic === topic && item.subscribed)) {
      const callback = entry.handlers.get('presence:sync')
      if (callback) queueMicrotask(() => callback({ payload: null }))
    }
  }
  return {
    Channel, channels, notifyPresence,
    members: [] as Array<{ id: string; name: string; color: string; avatarId: '01-cat' | '02-dog' | '08-star'; role: 'player' | 'spectator'; requestedRole: 'player' | 'spectator'; connected: boolean }>,
    gameId: '',
    dropResults: 0,
    actions: [] as unknown[],
    settlements: [] as Array<{
      winnerParticipantId: string
      placements: Array<{
        participantId: string; placement: number | null; disqualified: boolean; points: number
      }>
      walkover: boolean
    }>,
  }
})

vi.mock('../platform/lib/hostRoom', async (importOriginal) => ({
  ...await importOriginal<typeof import('../platform/lib/hostRoom')>(),
  fetchMembers: async () => structuredClone(fake.members),
  heartbeat: async () => {},
  setPresence: async (_room: string, id: string, connected: boolean) => {
    const member = fake.members.find((entry) => entry.id === id)
    if (member) member.connected = connected
  },
  startRoomGame: async () => ({
    gameId: fake.gameId,
    roster: fake.members.filter((member) => member.role === 'player').map((member) => ({
      userId: member.id, participantId: crypto.randomUUID(),
    })),
  }),
  fetchRoomStandings: async () => [],
  settleMatch: async (
    _roomId: string,
    _matchId: string,
    winnerParticipantId: string,
    placements: Array<{
      participantId: string; placement: number | null; disqualified: boolean; points: number
    }>,
    _fingerprint: string,
    walkover: boolean,
  ) => { fake.settlements.push({ winnerParticipantId, placements, walkover }) },
  returnToLobby: async () => {},
  closeRoom: async () => {},
}))

vi.mock('../platform/lib/clientRoom', () => ({ requestSeat: async () => {} }))

vi.mock('../platform/lib/realtime', async (importOriginal) => {
  const original = await importOriginal<typeof import('../platform/lib/realtime')>()
  return {
    ...original,
    channel: (topic: string) => {
      const channel = new fake.Channel(topic)
      fake.channels.push(channel)
      return channel
    },
    subscribe: async (target: InstanceType<typeof fake.Channel>, status?: (connected: boolean) => void) => {
      target.subscribed = true
      status?.(true)
      fake.notifyPresence(target.topic)
    },
    broadcast: async (sender: InstanceType<typeof fake.Channel>, event: string, payload: unknown) => {
      original.validatePayloadSize(payload)
      if (event === 'game:action') fake.actions.push(structuredClone(payload))
      if (event === 'room:action_result' && fake.dropResults > 0) {
        fake.dropResults--
        return
      }
      for (const receiver of fake.channels.filter((entry) =>
        entry !== sender && entry.subscribed && entry.topic === sender.topic)) {
        const callback = receiver.handlers.get(`broadcast:${event}`)
        if (callback) queueMicrotask(() => callback({ payload: structuredClone(payload) }))
      }
    },
  }
})

vi.mock('../platform/lib/supabase', () => ({
  getSupabase: () => ({
    removeChannel: async (target: InstanceType<typeof fake.Channel>) => {
      target.subscribed = false
      target.tracked = false
      fake.notifyPresence(target.topic)
      return 'ok'
    },
  }),
}))

import { HostSession } from '../platform/lib/hostSession'
import type { HostStatus } from '../platform/lib/hostSession'
import { PlayerSession } from '../platform/lib/playerSession'
import type { PlayerStatus } from '../platform/lib/playerSession'
import * as rules from '../games/yuno/logic'

afterEach(() => {
  vi.unstubAllGlobals()
  fake.channels.length = 0
  fake.members.length = 0
  fake.dropResults = 0
  fake.actions.length = 0
  fake.settlements.length = 0
})

describe('mocked room flow', () => {
  it('does not start timers when a phone closes during connection', async () => {
    vi.stubGlobal('window', globalThis)
    const timer = vi.spyOn(globalThis, 'setInterval')
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    let closing: Promise<void> | undefined
    const player = new PlayerSession({
      room,
      participant: { playerId: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', roomCode: room.code },
      role: 'player', requestedRole: 'player',
    }, {
      onUpdate: (status) => { if (status.connected) closing = player.disconnect() },
      onError: () => {},
    })
    try {
      await expect(player.connect()).rejects.toThrow('The room was closed.')
      await closing
      expect(timer).not.toHaveBeenCalled()
    } finally {
      timer.mockRestore()
      await player.disconnect()
    }
  })

  it('syncs a spectator and retries a draw after a lost confirmation without applying it twice', async () => {
    vi.stubGlobal('window', globalThis)
    const originalStart = rules.startGame
    const start = vi.spyOn(rules, 'startGame').mockImplementation((players, options) => {
      for (let attempt = 0; attempt < 100; attempt++) {
        const state = originalStart(players, options)
        if (state.discard[0]?.kind === 'number') return state
      }
      throw new Error('Could not create a neutral opening card for the room-flow test.')
    })
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    const errors: string[] = []
    const observed: { host?: HostStatus; first?: PlayerStatus; second?: PlayerStatus; spectator?: PlayerStatus } = {}
    const host = new HostSession(room, { onUpdate: (status) => { observed.host = status }, onError: (error) => errors.push(error) })
    const members = ['Alex', 'Sam'].map((name) => ({
      id: crypto.randomUUID(), name, color: '#b71c1c', avatarId: name === 'Alex' ? '01-cat' as const : '02-dog' as const, role: 'player' as const,
      requestedRole: 'player' as const, connected: false,
    }))
    const makePlayer = (member: typeof members[number], update: (status: PlayerStatus) => void) =>
      new PlayerSession({
        room, participant: { playerId: member.id, name: member.name, color: member.color, avatarId: member.avatarId, roomCode: room.code },
        role: 'player', requestedRole: 'player',
      }, { onUpdate: update, onError: (error) => errors.push(error) })
    const one = makePlayer(members[0]!, (status) => { observed.first = status })
    const two = makePlayer(members[1]!, (status) => { observed.second = status })
    const spectator = {
      id: crypto.randomUUID(), name: 'Taylor', color: '#0d47a1', avatarId: '08-star' as const, role: 'spectator' as const,
      requestedRole: 'spectator' as const, connected: false,
    }
    const watcher = new PlayerSession({
      room, participant: { playerId: spectator.id, name: spectator.name, color: spectator.color, avatarId: spectator.avatarId, roomCode: room.code },
      role: 'spectator', requestedRole: 'spectator',
    }, { onUpdate: (status) => { observed.spectator = status }, onError: (error) => errors.push(error) })
    try {
      await host.connect()
      fake.members.push(...members, spectator)
      await one.connect()
      await two.connect()
      await watcher.connect()
      await vi.waitFor(() => expect(observed.host?.members.filter((member) => member.connected)).toHaveLength(3))
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => {
        expect(errors).toEqual([])
        expect(observed.first?.state.hand?.cards).toHaveLength(7)
        expect(observed.second?.state.hand?.cards).toHaveLength(7)
        expect(observed.first?.state.game?.version).toBe(observed.first?.state.hand?.version)
        expect(observed.second?.state.game?.version).toBe(observed.second?.state.hand?.version)
        expect(observed.spectator?.state.game).not.toBeNull()
        expect(observed.spectator?.state.hand).toBeNull()
      }, { timeout: 5000 })
      if (!observed.first?.state.game) throw new Error('Missing game')
      const initialVersion = observed.first.state.game.version
      const currentPlayerId = observed.first.state.game.players[observed.first.state.game.current]!.id
      const actor = currentPlayerId === members[0]!.id ? one : two
      fake.dropResults = 1
      actor.dispatch({ type: 'draw' })
      await vi.waitFor(() => {
        expect(observed.first?.state.game?.version).toBe(initialVersion + 1)
        expect(observed.second?.state.game?.version).toBe(initialVersion + 1)
        expect(observed.spectator?.state.game?.version).toBe(initialVersion + 1)
        expect(observed.first?.pending).toBe(false)
        expect(observed.second?.pending).toBe(false)
      }, { timeout: 5000 })
      expect(fake.actions).toHaveLength(2)
      expect(fake.actions[1]).toEqual(fake.actions[0])
      expect(errors).toEqual([])
    } finally {
      start.mockRestore()
      await one.disconnect()
      await two.disconnect()
      await watcher.disconnect()
      await host.disconnect(false)
    }
  }, 10000)

  it('synchronizes a last-card call, winner and return to the lobby', async () => {
    vi.stubGlobal('window', globalThis)
    const originalStart = rules.startGame
    const start = vi.spyOn(rules, 'startGame').mockImplementation((players, options) => {
      const state = originalStart(players, options)
      const cards = [...state.drawPile, ...state.discard, ...Object.values(state.hands).flat()]
      const redNumbers = cards.filter((card) => card.color === 'red' && card.kind === 'number')
      const [top, first, last] = redNumbers
      if (!top || !first || !last) throw new Error('Missing test cards')
      const reserved = new Set([top.id, first.id, last.id])
      const remaining = cards.filter((card) => !reserved.has(card.id))
      state.discard = [top]
      state.hands[players[0]!.id] = [first, last]
      state.hands[players[1]!.id] = remaining.splice(0, 7)
      state.drawPile = remaining
      state.drawPile[state.drawPile.length - 1] = {
        id: crypto.randomUUID(), color: 'yellow', kind: 'number', value: first.value === 9 ? 8 : 9,
      }
      state.activeColor = 'red'
      state.current = 0
      state.direction = 1
      state.phase = 'turn'
      state.scores[players[0]!.id] = 499
      return state
    })
    const room = { id: crypto.randomUUID(), code: 'ABC234' }
    fake.gameId = crypto.randomUUID()
    const errors: string[] = []
    const observed: { first?: PlayerStatus; second?: PlayerStatus } = {}
    const host = new HostSession(room, { onUpdate: () => {}, onError: (error) => errors.push(error) })
    const members = ['Alex', 'Sam'].map((name) => ({
      id: crypto.randomUUID(), name, color: '#b71c1c', avatarId: name === 'Alex' ? '01-cat' as const : '02-dog' as const, role: 'player' as const,
      requestedRole: 'player' as const, connected: false,
    }))
    const makePlayer = (member: typeof members[number], update: (status: PlayerStatus) => void) =>
      new PlayerSession({
        room, participant: { playerId: member.id, name: member.name, color: member.color, avatarId: member.avatarId, roomCode: room.code },
        role: 'player', requestedRole: 'player',
      }, { onUpdate: update, onError: (error) => errors.push(error) })
    const one = makePlayer(members[0]!, (status) => { observed.first = status })
    const two = makePlayer(members[1]!, (status) => { observed.second = status })
    try {
      await host.connect()
      fake.members.push(...members)
      await one.connect()
      await two.connect()
      host.start('yuno', { turnSeconds: 'off' })
      await vi.waitFor(() => {
        expect(observed.first?.state.hand?.cards).toHaveLength(2)
        expect(observed.first?.pending).toBe(false)
        expect(observed.second?.state.hand?.cards).toHaveLength(7)
      }, { timeout: 5000 })
      const firstCard = observed.first!.state.hand!.cards[0]!
      one.dispatch({ type: 'play', cardId: firstCard.id })
      await vi.waitFor(() => {
        expect(observed.first?.state.game?.phase).toBe('turn')
        expect(observed.first?.state.game?.lastCardPlayerId).toBe(members[0]!.id)
        expect(observed.first?.pending).toBe(false)
      }, { timeout: 5000 })
      one.dispatch({ type: 'call' })
      await vi.waitFor(() => {
        expect(observed.second?.state.game?.players[observed.second.state.game.current]?.id).toBe(members[1]!.id)
        expect(observed.first?.state.game?.lastCardPlayerId).toBeNull()
        expect(observed.first?.pending).toBe(false)
      }, { timeout: 5000 })
      two.dispatch({ type: 'draw' })
      await vi.waitFor(() => {
        expect(observed.second?.state.hand?.cards).toHaveLength(8)
        expect(observed.second?.state.game?.phase).toBe('turn')
      }, { timeout: 5000 })
      await vi.waitFor(() => {
        expect(observed.first?.state.game?.players[observed.first.state.game.current]?.id).toBe(members[0]!.id)
        expect(observed.first?.pending).toBe(false)
        expect(observed.first?.state.hand?.version).toBe(observed.first?.state.game?.version)
      }, { timeout: 5000 })
      const lastCard = observed.first!.state.hand!.cards[0]!
      one.dispatch({ type: 'play', cardId: lastCard.id })
      await vi.waitFor(() => {
        expect(observed.first?.state.game?.phase).toBe('finished')
        expect(observed.second?.state.game?.winnerId).toBe(members[0]!.id)
      }, { timeout: 5000 })
      expect(fake.settlements).toHaveLength(1)
      expect(fake.settlements[0]?.placements.map((entry) => entry.placement)).toEqual([1, 2])
      host.lobby()
      await vi.waitFor(() => {
        expect(observed.first?.state.game).toBeNull()
        expect(observed.second?.state.game).toBeNull()
      }, { timeout: 5000 })
      expect(errors).toEqual([])
    } finally {
      start.mockRestore()
      await one.disconnect()
      await two.disconnect()
      await host.disconnect(false)
    }
  }, 30000)
})
