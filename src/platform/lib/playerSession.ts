import type { RealtimeChannel } from '@supabase/supabase-js'
import type { GameAction } from '../../games/yuno/types'
import { isGenericPrivateState, isGenericPublicState } from '../../games/adapter'
import type { GenericActionEnvelope } from '../../games/adapter'
import type { JoinResult } from './clientRoom'
import { requestSeat, roomAvailable } from './clientRoom'
import {
  applyGame, applyGenericGame, applyGenericPrivate, applyHand, applyLobby, applyStandings, initialClientState,
} from './clientState'
import type { ClientState } from './clientState'
import { actionPayload, parseActionResult } from './protocol'
import {
  broadcast, channel, CONNECT_PATIENCE_MS, ingressTopic, privateTopic, roomTopic, subscribe,
} from './realtime'
import { parseAnyGameSnapshot, parseAnyPrivateState, parseLobbySnapshot, parseStandingsSnapshot } from './snapshots'
import { getSupabase } from './supabase'

export type PlayerStatus = {
  state: ClientState
  connected: boolean
  pending: boolean
  canRetry: boolean
  expired: boolean
  /** This phone's own link is broken, rather than the host being quiet. */
  linkDown: boolean
  /** The host no longer lists this seat, so it has to be claimed again. */
  seatLost: boolean
}

type PendingAction = {
  id: string
  gameId: string
  payload: ReturnType<typeof actionPayload>
  attempts: number
  timer: number | null
  resolve?: () => void
  reject?: (reason: Error) => void
}

type Listeners = { onUpdate: (status: PlayerStatus) => void; onError: (message: string) => void }

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'The room encountered an unexpected error.'
}

export class PlayerSession {
  private readonly publicChannel: RealtimeChannel
  private readonly joinChannel: RealtimeChannel
  private readonly input: RealtimeChannel
  private output: RealtimeChannel | null = null
  private outputGameId: string | null = null
  private retiringOutput = false
  private readonly down = new Set<string>()
  private state = initialClientState()
  private serial: Promise<void> = Promise.resolve()
  private pending: PendingAction | null = null
  private minimumVersion: number | null = null
  private lastSync = 0
  private lastSnapshot = Date.now()
  private lastAvailabilityCheck = 0
  private expired = false
  private seatLost = false
  private seen = false
  private sendFailed = false
  private timer: number | null = null
  private syncTimer: number | null = null
  private started = false
  private closed = false

  get roomId(): string {
    return this.join.room.id
  }

  constructor(private readonly join: JoinResult, private readonly listeners: Listeners) {
    this.publicChannel = channel(roomTopic(join.room))
    this.joinChannel = channel(`${roomTopic(join.room)}:join`)
    this.input = channel(ingressTopic(join.room, join.participant.playerId))
  }

  private synchronized(): boolean {
    const { game, genericGame, hand } = this.state
    const member = this.state.members.find((entry) => entry.id === this.join.participant.playerId)
    if (genericGame) return true
    if (game && member?.role === 'spectator') return true
    return !!game && !!hand && game.gameId === hand.gameId && game.version === hand.version
  }

  private update(): void {
    const confirmed = this.minimumVersion === null ||
      (!!this.state.game && !!this.state.hand &&
        this.state.game.version >= this.minimumVersion && this.state.hand.version >= this.minimumVersion)
    if (confirmed) this.minimumVersion = null
    this.listeners.onUpdate({
      state: this.state,
      connected: this.started && !this.expired && this.down.size === 0 && Date.now() - this.lastSnapshot < 45000,
      pending: this.pending !== null || !confirmed,
      canRetry: this.pending !== null && this.pending.attempts >= 3,
      expired: this.expired,
      linkDown: this.started && (this.down.size > 0 || this.sendFailed),
      seatLost: this.seatLost,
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
    if (this.closed || (key === 'output' && this.retiringOutput)) return
    const recovering = connected && this.down.has(key)
    if (connected) this.down.delete(key)
    else this.down.add(key)
    this.update()
    if (recovering && this.started) this.schedule(async () => {
      if (key === 'input') await this.track()
      await this.sync()
    })
  }

  private async track(): Promise<void> {
    const result = await this.input.track({})
    if (result !== 'ok') throw new Error('Could not announce this phone to the host.')
  }

  async connect(): Promise<void> {
    this.publicChannel.on('broadcast', { event: 'room:lobby_state' }, ({ payload }) => {
      this.schedule(async () => {
        const lobby = parseLobbySnapshot(payload, this.join.room.id)
        this.lastSnapshot = Date.now()
        this.state = applyLobby(this.state, lobby)
        const member = this.state.members.find((entry) => entry.id === this.join.participant.playerId)
        if (member) this.seen = true
        // A list sent just before this seat was added does not mean the seat is gone.
        if (this.started && this.seen && !member) {
          this.expired = true
          this.seatLost = true
          this.update()
          await this.disconnect()
          return
        }
        const gameId = member?.role === 'player' ? this.state.gameId : null
        if (gameId !== this.outputGameId) {
          await this.changeOutput(gameId)
          await this.sync()
        }
        this.update()
      })
    })
    this.publicChannel.on('broadcast', { event: 'game:public_state' }, ({ payload }) => {
      this.schedule(async () => {
        const game = parseAnyGameSnapshot(payload, this.join.room.id)
        this.lastSnapshot = Date.now()
        this.state = isGenericPublicState(game)
          ? applyGenericGame(this.state, game)
          : applyGame(this.state, game)
        this.update()
        if (!isGenericPublicState(game) && (this.state.gameId !== game.gameId || !this.synchronized())) await this.sync()
      })
    })
    this.publicChannel.on('broadcast', { event: 'room:member_removed' }, ({ payload }) => {
      this.schedule(async () => {
        if (typeof payload === 'object' && payload !== null &&
            'roomId' in payload && payload.roomId === this.join.room.id &&
            'memberId' in payload && payload.memberId === this.join.participant.playerId) {
          this.expired = true
          this.listeners.onError('You were removed from the room by the host.')
          this.update()
          await this.disconnect()
        }
      })
    })
    this.publicChannel.on('broadcast', { event: 'room:standings' }, ({ payload }) => {
      this.schedule(async () => {
        const standings = parseStandingsSnapshot(payload, this.join.room.id)
        this.lastSnapshot = Date.now()
        this.state = applyStandings(this.state, standings.revision, standings.standings)
        this.update()
      })
    })
    await subscribe(this.publicChannel, (connected) => this.status('public', connected), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    await subscribe(this.joinChannel, (connected) => this.status('join', connected), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    await subscribe(this.input, (connected) => this.status('input', connected), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    await this.track()
    if (this.closed) throw new Error('The room was closed.')
    this.started = true
    this.update()
    await this.sync()
    if (this.closed) throw new Error('The room was closed.')
    this.timer = window.setInterval(() => this.schedule(async () => {
      this.update()
      const quiet = Date.now() - this.lastSnapshot
      if (!this.state.members.length || (this.state.gameId !== null && !this.synchronized()) ||
          (quiet >= 20000 && Date.now() - this.lastSync >= 10000)) await this.sync()
      if (!this.expired && quiet >= 30000 && Date.now() - this.lastAvailabilityCheck >= 30000) {
        this.lastAvailabilityCheck = Date.now()
        let available = true
        try {
          available = await roomAvailable(this.join.room.id)
        } catch {
          this.sendFailed = true
        }
        if (!available) {
          this.expired = true
          this.seatLost = true
        }
        this.update()
      }
    }), 3000)
  }

  private async changeOutput(gameId: string | null): Promise<void> {
    if (this.pending?.timer !== null && this.pending?.timer !== undefined) window.clearTimeout(this.pending.timer)
    this.pending?.reject?.(new Error('The game changed before the action was confirmed.'))
    this.pending = null
    this.minimumVersion = null
    if (this.output) {
      const old = this.output
      this.output = null
      this.outputGameId = null
      this.retiringOutput = true
      try {
        const result = await getSupabase().removeChannel(old)
        if (result !== 'ok') throw new Error('Could not close the previous game connection.')
      } finally {
        this.down.delete('output')
        this.retiringOutput = false
      }
    }
    if (this.closed) throw new Error('The room was closed.')
    if (gameId === null) return
    const output = channel(privateTopic(this.join.room, this.join.participant.playerId, gameId))
    this.output = output
    this.outputGameId = gameId
    output.on('broadcast', { event: 'game:private_hand' }, ({ payload }) => {
      this.schedule(async () => {
        const hand = parseAnyPrivateState(payload, this.join.room.id, this.join.participant.playerId)
        this.state = isGenericPrivateState(hand)
          ? applyGenericPrivate(this.state, hand)
          : applyHand(this.state, hand)
        this.update()
        if (!isGenericPrivateState(hand) && !this.synchronized()) await this.sync()
      })
    })
    output.on('broadcast', { event: 'room:action_result' }, ({ payload }) => {
      this.schedule(async () => {
        const result = parseActionResult(payload, this.join.room.id, gameId)
        if (!this.pending || this.pending.gameId !== gameId || result.actionId !== this.pending.id) return
        const pending = this.pending
        if (pending.timer !== null) window.clearTimeout(pending.timer)
        this.pending = null
        this.minimumVersion = result.version
        if (result.status === 'rejected') {
          this.listeners.onError(result.reason ?? 'The action was rejected.')
          pending?.reject?.(new Error(result.reason ?? 'The action was rejected.'))
        } else pending?.resolve?.()
        this.update()
        await this.sync()
      })
    })
    await subscribe(output, (connected) => this.status('output', connected), CONNECT_PATIENCE_MS)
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
    const payload = { v: 1, roomId: this.join.room.id, event: 'room:sync_request' }
    const member = this.state.members.find((entry) => entry.id === this.join.participant.playerId)
    const failedBefore = this.sendFailed
    try {
      await broadcast(member?.role === 'player' ? this.input : this.joinChannel, 'room:sync_request', payload)
      this.sendFailed = false
    } catch {
      this.sendFailed = true
    }
    if (this.sendFailed !== failedBefore) this.update()
  }

  private async sendPending(): Promise<void> {
    const pending = this.pending
    if (!pending || this.closed) return
    pending.attempts++
    try {
      await broadcast(this.input, 'game:action', pending.payload)
    } catch (error) {
      this.listeners.onError(`Action delivery is uncertain: ${message(error)}`)
    }
    if (this.pending !== pending || this.closed) return
    if (pending.attempts >= 3) {
      this.listeners.onError('No confirmation arrived. Sync or retry the same action.')
      pending.reject?.(new Error('No confirmation arrived for the action.'))
      await this.sync()
      this.update()
      return
    }
    pending.timer = window.setTimeout(() => this.schedule(() => this.sendPending()), 2000)
    this.update()
  }

  dispatchGeneric(payload: unknown): void {
    const game = this.state.genericGame
    const member = this.state.members.find((entry) => entry.id === this.join.participant.playerId)
    if (!game || this.expired || this.down.size > 0 || member?.role !== 'player') return
    const action: GenericActionEnvelope = { type: 'GAME_ACTION', gameKey: game.gameKey, payload }
    this.schedule(async () => {
      const id = crypto.randomUUID()
      await broadcast(this.input, 'game:action', actionPayload(this.join.room.id, game.gameId, id, game.version, action))
    })
  }

  dispatch(action: GameAction): void {
    void this.submit(action).catch((error: unknown) => this.listeners.onError(message(error)))
  }

  private async submit(action: GameAction): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.schedule(async () => {
      const game = this.state.game
      if (this.expired || this.pending || this.minimumVersion !== null || !game || !this.synchronized() ||
          this.down.size > 0 || Date.now() - this.lastSnapshot >= 45000) {
        reject(new Error('Wait for your phone to synchronize before acting.'))
        return
      }
      const id = crypto.randomUUID()
      this.pending = {
        id, gameId: game.gameId,
        payload: actionPayload(this.join.room.id, game.gameId, id, game.version, action),
        attempts: 0, timer: null, resolve, reject,
      }
      this.update()
      await this.sendPending()
    })
    })
  }

  async leaveMatch(): Promise<void> {
    if (this.state.game?.phase !== 'round-ended') return
    await this.submit({ type: 'leave-match' })
  }

  retry(): void {
    this.schedule(async () => {
      if (!this.pending || this.pending.attempts < 3) return
      this.pending.attempts = 0
      this.update()
      await this.sendPending()
    })
  }

  requestSync(): void {
    this.schedule(() => this.sync())
  }

  seat(requested: boolean): void {
    this.schedule(async () => {
      await requestSeat(this.join.room.id, requested)
      await this.sync()
    })
  }

  async disconnect(): Promise<void> {
    this.closed = true
    if (this.timer !== null) window.clearInterval(this.timer)
    if (this.syncTimer !== null) window.clearTimeout(this.syncTimer)
    if (this.pending?.timer !== null && this.pending?.timer !== undefined) window.clearTimeout(this.pending.timer)
    this.pending?.reject?.(new Error('The room connection closed before the action was confirmed.'))
    const channels = [this.publicChannel, this.joinChannel, this.input, ...(this.output ? [this.output] : [])]
    const results = await Promise.all(channels.map((target) => getSupabase().removeChannel(target)))
    if (results.some((result) => result !== 'ok')) throw new Error('Could not close all room connections.')
  }
}
