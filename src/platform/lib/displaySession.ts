import type { RealtimeChannel } from '@supabase/supabase-js'
import type { JoinResult } from './clientRoom'
import { roomAvailable } from './clientRoom'
import { isGenericPublicState } from '../../games/adapter'
import { applyGame, applyGenericGame, applyLobby, applyStandings, initialClientState } from './clientState'
import type { ClientState } from './clientState'
import { parseAnyGameSnapshot, parseLobbySnapshot, parseStandingsSnapshot } from './snapshots'
import { broadcast, channel, CONNECT_PATIENCE_MS, displayTopic, roomTopic, subscribe } from './realtime'
import { getSupabase } from './supabase'

export type DisplayStatus = {
  state: ClientState
  connected: boolean
  expired: boolean
  stale: boolean
  /** This screen's own link is broken, rather than the host being quiet. */
  linkDown: boolean
}
type Listeners = { onUpdate: (status: DisplayStatus) => void; onError: (message: string) => void }

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'This screen\'s connection had an unexpected error.'
}

export class DisplaySession {
  private readonly publicChannel: RealtimeChannel
  private readonly joinChannel: RealtimeChannel
  private readonly displayChannel: RealtimeChannel
  private readonly down = new Set<string>()
  private state = initialClientState()
  private serial: Promise<void> = Promise.resolve()
  private lastSnapshot = Date.now()
  private lastAvailabilityCheck = 0
  private syncTimer: number | null = null
  private watchTimer: number | null = null
  private lastSync = 0
  private expired = false
  private sendFailed = false
  private started = false
  private closed = false

  constructor(private readonly join: JoinResult, private readonly listeners: Listeners) {
    this.publicChannel = channel(roomTopic(join.room))
    this.joinChannel = channel(`${roomTopic(join.room)}:join`)
    this.displayChannel = channel(displayTopic(join.room, join.participant.playerId))
  }

  private update(): void {
    const stale = this.started && Date.now() - this.lastSnapshot >= 30000
    this.listeners.onUpdate({
      state: this.state,
      connected: this.started && !this.expired && this.down.size === 0 && !stale,
      expired: this.expired,
      stale,
      linkDown: this.started && (this.down.size > 0 || this.sendFailed),
    })
  }

  private schedule(work: () => Promise<void>): void {
    this.serial = this.serial.then(async () => {
      if (!this.closed) await work()
    }).catch((error: unknown) => {
      if (!this.closed) this.listeners.onError(message(error))
    })
  }

  /** A break in the link shows as "reconnecting", not as an error to dismiss. */
  private status(key: string, connected: boolean): void {
    if (this.closed) return
    if (connected) this.down.delete(key)
    else this.down.add(key)
    this.update()
    if (connected && this.started) this.schedule(() => this.sync())
  }

  async connect(): Promise<void> {
    this.publicChannel.on('broadcast', { event: 'room:lobby_state' }, ({ payload }) => {
      this.schedule(async () => {
        const snapshot = parseLobbySnapshot(payload, this.join.room.id)
        this.lastSnapshot = Date.now()
        this.state = applyLobby(this.state, snapshot)
        this.update()
      })
    })
    this.publicChannel.on('broadcast', { event: 'game:public_state' }, ({ payload }) => {
      this.schedule(async () => {
        this.lastSnapshot = Date.now()
        const game = parseAnyGameSnapshot(payload, this.join.room.id)
        this.state = isGenericPublicState(game)
          ? applyGenericGame(this.state, game)
          : applyGame(this.state, game)
        this.update()
      })
    })
    this.publicChannel.on('broadcast', { event: 'room:member_removed' }, ({ payload }) => {
      this.schedule(async () => {
        if (typeof payload === 'object' && payload !== null &&
            'roomId' in payload && payload.roomId === this.join.room.id &&
            'memberId' in payload && payload.memberId === this.join.participant.playerId) {
          this.expired = true
          this.listeners.onError('This display was removed from the room by the host.')
          this.update()
          await this.disconnect()
        }
      })
    })
    this.publicChannel.on('broadcast', { event: 'room:standings' }, ({ payload }) => {
      this.schedule(async () => {
        const snapshot = parseStandingsSnapshot(payload, this.join.room.id)
        this.lastSnapshot = Date.now()
        this.state = applyStandings(this.state, snapshot.revision, snapshot.standings)
        this.update()
      })
    })
    await subscribe(this.publicChannel, (connected) => this.status('public', connected), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    await subscribe(this.joinChannel, (connected) => this.status('join', connected), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    await subscribe(this.displayChannel, (connected) => this.status('display', connected), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    const tracked = await this.displayChannel.track({})
    if (tracked !== 'ok') throw new Error('Could not tell the host about this screen.')
    if (this.closed) throw new Error('The room was closed.')
    this.started = true
    this.update()
    await this.sync()
    this.watchTimer = window.setInterval(() => {
      const quiet = Date.now() - this.lastSnapshot
      if (quiet >= 20000 && Date.now() - this.lastSync >= 10000) this.schedule(() => this.sync())
      if (quiet >= 30000 && Date.now() - this.lastAvailabilityCheck >= 30000) {
        this.lastAvailabilityCheck = Date.now()
        this.schedule(async () => {
          try {
            if (!await roomAvailable(this.join.room.id)) this.expired = true
          } catch {
            this.sendFailed = true
          }
          this.update()
        })
      } else this.update()
    }, 3000)
  }

  private async sync(): Promise<void> {
    if (!this.started || this.closed || this.expired) return
    const remaining = 1000 - (Date.now() - this.lastSync)
    if (remaining > 0) {
      if (this.syncTimer === null) this.syncTimer = window.setTimeout(() => {
        this.syncTimer = null
        this.schedule(() => this.sync())
      }, remaining)
      return
    }
    this.lastSync = Date.now()
    const failedBefore = this.sendFailed
    try {
      await broadcast(this.joinChannel, 'room:sync_request', {
        v: 1, roomId: this.join.room.id, event: 'room:sync_request',
      })
      this.sendFailed = false
    } catch {
      this.sendFailed = true
    }
    if (this.sendFailed !== failedBefore) this.update()
  }

  requestSync(): void {
    this.schedule(() => this.sync())
  }

  async disconnect(): Promise<void> {
    this.closed = true
    if (this.watchTimer !== null) window.clearInterval(this.watchTimer)
    if (this.syncTimer !== null) window.clearTimeout(this.syncTimer)
    const results = await Promise.all([
      this.publicChannel, this.joinChannel, this.displayChannel,
    ].map((target) => getSupabase().removeChannel(target)))
    if (results.some((result) => result !== 'ok')) throw new Error('Could not close all of this screen\'s connections.')
  }
}
