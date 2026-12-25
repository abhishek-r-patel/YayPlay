import type { RealtimeChannel } from '@supabase/supabase-js'
import { GameAuthority } from '../../games/color-clash/authority'
import { playableCardIds, publicGame, startGame } from '../../games/color-clash/logic'
import type { PublicGame } from '../../games/color-clash/types'
import { encodeHand } from '../../games/color-clash/wire'
import type { Member, RoomInfo } from '../types/room'
import { closeRoom, fetchMembers, heartbeat, returnToLobby, setPresence, startRoomGame } from './hostRoom'
import { isSyncRequest, parseActionEnvelope } from './protocol'
import { broadcast, channel, ingressTopic, privateTopic, roomTopic, subscribe } from './realtime'
import { getSupabase } from './supabase'

export type HostStatus = { members: Member[]; game: PublicGame | null; connected: boolean }
type Listeners = { onUpdate: (status: HostStatus) => void; onError: (message: string) => void }

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'The room encountered an unexpected error.'
}

export class HostSession {
  private readonly publicChannel: RealtimeChannel
  private readonly joinChannel: RealtimeChannel
  private readonly inbound = new Map<string, RealtimeChannel>()
  private readonly outbound = new Map<string, RealtimeChannel>()
  private readonly down = new Set<string>()
  private readonly retiring = new Set<string>()
  private readonly scheduled = new Set<string>()
  private readonly syncTimes = new Map<string, number>()
  private readonly actionRates = new Map<string, { tokens: number; updatedAt: number }>()
  private members: Member[] = []
  private authority: GameAuthority | null = null
  private revision = 0
  private serial: Promise<void> = Promise.resolve()
  private timers: number[] = []
  private closed = false
  private started = false

  constructor(private readonly room: RoomInfo, private readonly listeners: Listeners) {
    this.publicChannel = channel(roomTopic(room))
    this.joinChannel = channel(`${roomTopic(room)}:join`)
  }

  private update(): void {
    this.listeners.onUpdate({
      members: this.members,
      game: this.authority ? publicGame(this.authority.snapshot()) : null,
      connected: this.started && this.down.size === 0,
    })
  }

  private schedule(work: () => Promise<void>, key?: string): void {
    if (this.closed || (key && this.scheduled.has(key))) return
    if (key) this.scheduled.add(key)
    this.serial = this.serial.then(async () => {
      if (!this.closed) await work()
    }).catch((error: unknown) => {
      if (!this.closed) this.listeners.onError(message(error))
    }).finally(() => {
      if (key) this.scheduled.delete(key)
    })
  }

  private status(key: string, connected: boolean, error?: Error): void {
    if (this.closed || this.retiring.has(key)) return
    const recovering = connected && this.down.has(key)
    if (connected) this.down.delete(key)
    else {
      this.down.add(key)
      this.listeners.onError(error?.message ?? 'The room connection was interrupted.')
    }
    this.update()
    if (recovering && this.started) this.schedule(async () => {
      await this.refreshMembers()
      await this.publish()
    })
  }

  async connect(): Promise<void> {
    this.joinChannel.on('broadcast', { event: 'room:sync_request' }, ({ payload }) => {
      try {
        if (!isSyncRequest(payload, this.room.id) || !this.allowSync('public')) return
      } catch (error) {
        if (!(error instanceof Error)) throw error
        this.listeners.onError('An invalid room request was rejected.')
        return
      }
      this.schedule(async () => {
        await this.refreshMembers()
        await this.publish('public')
      })
    })
    await subscribe(this.publicChannel, (connected, error) => this.status('public', connected, error))
    if (this.closed) throw new Error('The room was closed.')
    await subscribe(this.joinChannel, (connected, error) => this.status('join', connected, error))
    if (this.closed) throw new Error('The room was closed.')
    await this.refreshMembers()
    if (this.closed) throw new Error('The room was closed.')
    this.started = true
    this.update()
    await this.publish()
    if (this.closed) throw new Error('The room was closed.')
    this.timers.push(window.setInterval(() => this.schedule(async () => {
      await heartbeat(this.room.id)
      const changed = await this.refreshMembers()
      await this.publish(changed ? 'all' : 'lobby')
    }, 'heartbeat'), 30000))
    this.timers.push(window.setInterval(() => this.schedule(async () => {
      const changed = await this.refreshMembers()
      await this.publish(changed ? 'all' : 'lobby')
    }, 'members'), 10000))
    this.timers.push(window.setInterval(() => this.schedule(async () => {
      if (!this.authority) return
      const before = this.authority.snapshot().version
      this.authority.advanceClock(Date.now())
      if (this.authority.snapshot().version !== before) await this.publish()
    }, 'clock'), 250))
  }

  private allowSync(key: string): boolean {
    const now = Date.now()
    if (now - (this.syncTimes.get(key) ?? 0) < 1000) return false
    this.syncTimes.set(key, now)
    return true
  }

  private allowAction(id: string): boolean {
    const now = Date.now()
    const bucket = this.actionRates.get(id) ?? { tokens: 4, updatedAt: now }
    bucket.tokens = Math.min(4, bucket.tokens + Math.max(0, now - bucket.updatedAt) * 2 / 1000)
    bucket.updatedAt = Math.max(now, bucket.updatedAt)
    if (bucket.tokens < 1) {
      this.actionRates.set(id, bucket)
      return false
    }
    bucket.tokens--
    this.actionRates.set(id, bucket)
    return true
  }

  private async remove(target: RealtimeChannel, key: string): Promise<void> {
    this.retiring.add(key)
    try {
      const result = await getSupabase().removeChannel(target)
      if (result !== 'ok') throw new Error('Could not close a room connection.')
    } finally {
      this.down.delete(key)
      this.retiring.delete(key)
    }
  }

  private async refreshMembers(): Promise<boolean> {
    const members = await fetchMembers(this.room.id)
    if (this.closed) throw new Error('The room was closed.')
    const ids = new Set(members.map((member) => member.id))
    for (const [id, input] of this.inbound) {
      if (ids.has(id)) continue
      this.inbound.delete(id)
      await this.remove(input, `in:${id}`)
      const output = this.outbound.get(id)
      if (output) {
        this.outbound.delete(id)
        await this.remove(output, `out:${id}`)
      }
    }
    const changed = JSON.stringify(this.members) !== JSON.stringify(members)
    this.members = members
    if (changed) this.revision++
    for (const member of members) {
      if (this.closed) throw new Error('The room was closed.')
      if (this.inbound.has(member.id)) continue
      const input = channel(ingressTopic(this.room, member.id))
      this.inbound.set(member.id, input)
      input.on('presence', { event: 'sync' }, () => {
        const present = Object.keys(input.presenceState()).length > 0
        this.schedule(async () => {
          const current = this.members.find((entry) => entry.id === member.id)
          if (!current || current.connected === present) return
          await setPresence(this.room.id, member.id, present)
          await this.refreshMembers()
          if (this.authority?.snapshot().players.some((player) => player.id === member.id)) {
            this.authority.setConnection(member.id, present, Date.now())
          }
          await this.publish()
        })
      })
      input.on('broadcast', { event: 'room:sync_request' }, ({ payload }) => {
        try {
          if (!isSyncRequest(payload, this.room.id) || !this.allowSync(member.id)) return
        } catch (error) {
          if (!(error instanceof Error)) throw error
          this.listeners.onError('An invalid room request was rejected.')
          return
        }
        this.schedule(async () => {
          await this.refreshMembers()
          await this.publish()
        })
      })
      input.on('broadcast', { event: 'game:action' }, ({ payload }) => {
        let action: ReturnType<typeof parseActionEnvelope>
        try {
          action = parseActionEnvelope(payload, this.room.id)
        } catch (error) {
          if (!(error instanceof Error)) throw error
          this.listeners.onError('An invalid game action was rejected.')
          return
        }
        if (!this.allowAction(member.id)) {
          if (this.allowSync(`rate:${member.id}`)) this.schedule(async () => {
            const state = this.authority?.snapshot()
            const output = this.outbound.get(member.id)
            if (!state || !output || action.gameId !== state.gameId) return
            if (!this.authority) return
            const result = this.authority.rejectRateLimited(member.id, action)
            await broadcast(output, 'room:action_result', {
              v: 1, roomId: this.room.id, event: 'room:action_result', gameId: state.gameId,
              ...result,
            })
          })
          return
        }
        this.schedule(async () => {
          await this.refreshMembers()
          const current = this.members.find((entry) => entry.id === member.id)
          if (!current || !this.authority) return
          const result = this.authority.dispatch(current.id, current.role, action, Date.now())
          const output = this.outbound.get(current.id)
          if (output) await broadcast(output, 'room:action_result', {
            v: 1, roomId: this.room.id, event: 'room:action_result', gameId: action.gameId, ...result,
          })
          await this.publish()
        })
      })
      await subscribe(input, (connected, error) => this.status(`in:${member.id}`, connected, error))
    }
    this.update()
    return changed
  }

  private async openHands(): Promise<void> {
    if (!this.authority) return
    const game = this.authority.snapshot()
    for (const player of game.players) {
      if (this.outbound.has(player.id) || !this.members.some((member) => member.id === player.id && member.role === 'player')) continue
      const output = channel(privateTopic(this.room, player.id, game.gameId))
      this.outbound.set(player.id, output)
      await subscribe(output, (connected, error) => this.status(`out:${player.id}`, connected, error))
    }
  }

  private async publish(mode: 'all' | 'lobby' | 'public' = 'all'): Promise<void> {
    if (this.closed) return
    const state = this.authority?.snapshot() ?? null
    await broadcast(this.publicChannel, 'room:lobby_state', {
      v: 1, roomId: this.room.id, event: 'room:lobby_state', revision: this.revision,
      gameId: state?.gameId ?? null, members: this.members,
    })
    if (state && mode !== 'lobby') {
      await broadcast(this.publicChannel, 'game:public_state', {
        v: 1, roomId: this.room.id, event: 'game:public_state', state: publicGame(state),
      })
      if (mode === 'all') await Promise.all(state.players.map(async (player) => {
        const member = this.members.find((entry) => entry.id === player.id && entry.role === 'player')
        const output = this.outbound.get(player.id)
        if (!member || !output) return
        await broadcast(output, 'game:private_hand', {
          v: 1, roomId: this.room.id, event: 'game:private_hand', gameId: state.gameId,
          playerId: player.id, version: state.version,
          cards: encodeHand(state.hands[player.id]!, playableCardIds(state, player.id)),
        })
      }))
    }
    this.update()
  }

  start(turnSeconds: 30 | 60 | 90 | null): void {
    this.schedule(async () => {
      if (this.authority) throw new Error('A game is already in progress.')
      const gameId = await startRoomGame(this.room.id)
      try {
        await this.refreshMembers()
        const players = this.members.filter((member) => member.role === 'player').map(({ id, name, color, connected }) =>
          ({ id, name, color, connected }))
        const state = startGame(players, { turnSeconds })
        state.gameId = gameId
        this.authority = new GameAuthority(state)
        await this.openHands()
        this.revision++
        await this.publish()
      } catch (error) {
        this.authority = null
        let cleanupError: unknown = null
        try {
          await returnToLobby(this.room.id)
        } catch (rollbackError) {
          cleanupError = rollbackError
        }
        for (const [id, output] of this.outbound) {
          this.outbound.delete(id)
          try {
            await this.remove(output, `out:${id}`)
          } catch (closeError) {
            cleanupError = cleanupError ?? closeError
          }
        }
        if (cleanupError) throw new Error(`Could not start the game: ${message(error)}. Cleanup also failed: ${message(cleanupError)}`)
        throw error
      }
    })
  }

  lobby(): void {
    this.schedule(async () => {
      await returnToLobby(this.room.id)
      this.authority = null
      for (const [id, output] of this.outbound) {
        this.outbound.delete(id)
        await this.remove(output, `out:${id}`)
      }
      this.revision++
      await this.refreshMembers()
      await this.publish()
    })
  }

  async disconnect(endRoom: boolean): Promise<void> {
    this.closed = true
    this.timers.forEach((timer) => window.clearInterval(timer))
    let closeError: unknown = null
    if (endRoom) {
      try {
        await closeRoom(this.room.id)
      } catch (error) {
        closeError = error
      }
    }
    const channels = [this.publicChannel, this.joinChannel, ...this.inbound.values(), ...this.outbound.values()]
    const results = await Promise.all(channels.map((target) => getSupabase().removeChannel(target)))
    if (closeError) throw new Error(`Could not end the room: ${message(closeError)}`)
    if (results.some((result) => result !== 'ok')) throw new Error('Could not close all room connections.')
  }
}
