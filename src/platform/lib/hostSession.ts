import type { RealtimeChannel } from '@supabase/supabase-js'
import { GameAuthority } from '../../games/yuno/authority'
import {
  challengeRevealFor, finalPlacements, playableCardIds, publicGame, startGame, startNextRound,
} from '../../games/yuno/logic'
import type { GameAction, GameState, PublicGame } from '../../games/yuno/types'
import { findGame } from '../../games/registry'
import type { GameSettings } from '../../games/registry'
import { findGameAdapter } from '../../games/adapters'
import type { GameModule, GenericPrivateState, GenericPublicState } from '../../games/adapter'
import { encodeHand } from '../../games/yuno/wire'
import type { Member, PrivateHand, RoomInfo, RoomStanding } from '../types/room'
import {
  clearHostCheckpoint,
  rebuildDeadline,
  remainingMsFromDeadline,
  saveHostCheckpoint,
  shiftTimestamps,
} from './hostCheckpoint'
import type { HostCheckpointPayload } from './hostCheckpoint'
import {
  closeRoom, disqualifyPlayer, fetchMembers, fetchRoomStandings, heartbeat,
  returnToLobby, setMatchPublish, setPresence, settleMatch, settleTeamMatch, startRoomGame,
} from './hostRoom'
import { isSyncRequest, parseActionEnvelope } from './protocol'
import {
  broadcast, channel, ChannelClosedError, CONNECT_PATIENCE_MS, displayTopic, ingressTopic, privateTopic, roomTopic, subscribe,
} from './realtime'
import { getSupabase } from './supabase'
import { startTicker } from './ticker'
import { validateGameSettings } from './gameSettings'

export type HostStatus = {
  members: Member[]
  game: PublicGame | null
  genericGame?: GenericPublicState | null
  genericLocalPrivate?: GenericPrivateState | null
  /** The room's own link works. One player's broken link does not count. */
  connected: boolean
  localPlayerId: string | null
  localHand: PrivateHand | null
  localPending: boolean
  standings: RoomStanding[]
  starting: boolean
  transitioning: boolean
  resultStatus: 'idle' | 'saving' | 'saved' | 'failed'
  resultError: string | null
  /** Away players the game is waiting on, who the host may skip now. */
  skippable?: Array<{ id: string; name: string }>
  /** The same game can be started again with the same settings. */
  canReplay?: boolean
}
type Listeners = { onUpdate: (status: HostStatus) => void; onError: (message: string) => void }

export const AWAY_SKIP_MS = 60_000
const CHECKPOINT_EVERY_MS = 2000
const CHECKPOINT_REFRESH_MS = 10_000
// Puts a resumed game ahead of anything players saw after the last save, so they accept it.
const RESUME_VERSION_JUMP = 1000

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
  private members: Member[] = []
  private authority: GameAuthority | null = null
  private adapter: GameModule<any> | null = null
  private adapterState: unknown = null
  private readonly seenAdapterActions = new Set<string>()
  // Starts from the clock so a refreshed host page carries on above what phones have already seen.
  private revision = Date.now()
  private serial: Promise<void> = Promise.resolve()
  private timers: Array<() => void> = []
  private closed = false
  private started = false
  private localPending = false
  private starting = false
  private transitioning = false
  private resultStatus: HostStatus['resultStatus'] = 'idle'
  private resultError: string | null = null
  private standings: RoomStanding[] = []
  private participantByUserId = new Map<string, string>()
  private readonly settledMatches = new Set<string>()
  private readonly settlingMatches = new Set<string>()
  private publishHallOfFame = true
  private hostGeneration = 1
  private lastStart: { gameId: string; settings: GameSettings; publish: boolean } | null = null
  private lastSavedVersion = -1
  private lastSavedAt = 0
  private checkpointWrite: Promise<unknown> = Promise.resolve()
  private readonly awaySince = new Map<string, number>()

  constructor(private readonly room: RoomInfo, private readonly listeners: Listeners) {
    this.publicChannel = channel(roomTopic(room))
    this.joinChannel = channel(`${roomTopic(room)}:join`)
  }

  private update(): void {
    const state = this.authority?.snapshot() ?? null
    const localPlayerId = this.room.hostUserId &&
      this.members.some((member) => member.id === this.room.hostUserId && member.role === 'player')
      ? this.room.hostUserId
      : null
    const localHand: PrivateHand | null = state && localPlayerId
      ? {
          gameId: state.gameId,
          version: state.version,
          cards: state.hands[localPlayerId] ?? [],
          playableCardIds: state.hands[localPlayerId] ? playableCardIds(state, localPlayerId) : [],
          drawnCardId: state.drawnChoice?.playerId === localPlayerId ? state.drawnChoice.card.id : null,
          challengeReveal: challengeRevealFor(state, localPlayerId),
        }
      : null
    const genericGame = this.publicState()
    const genericLocalPrivate = this.adapter && this.adapterState !== null && localPlayerId
      ? this.adapter.privateSnapshot(this.adapterState, localPlayerId)
      : null
    this.listeners.onUpdate({
      members: this.members,
      game: state ? publicGame(state) : null,
      genericGame,
      genericLocalPrivate,
      connected: this.started && !this.down.has('public') && !this.down.has('join'),
      localPlayerId,
      localHand,
      localPending: this.localPending,
      standings: this.standings,
      starting: this.starting,
      transitioning: this.transitioning,
      resultStatus: this.resultStatus,
      resultError: this.resultError,
      skippable: this.skippablePlayers(),
      canReplay: this.lastStart !== null,
    })
  }

  /** What every screen sees, plus the time left and final places in a form each can use directly. */
  private publicState(): GenericPublicState | null {
    if (!this.adapter || this.adapterState === null) return null
    const state = this.adapter.publicSnapshot(this.adapterState)
    if (state.turnDeadline !== null) state.remainingMs = Math.max(0, state.turnDeadline - Date.now())
    if (state.phase === 'finished' && !this.adapter.teamWon) {
      const places = this.adapter.getPlacements(this.adapterState)
      state.places = state.players.map((player) => {
        const entry = places.find((place) => place.playerId === player.id)
        return entry && !entry.disqualified ? entry.placement : 0
      })
    }
    return state
  }

  private isAway(playerId: string): boolean {
    return playerId !== this.room.hostUserId &&
      !this.members.some((member) => member.id === playerId && member.connected)
  }

  private skippablePlayers(): Array<{ id: string; name: string }> {
    const now = Date.now()
    if (this.adapter && this.adapterState !== null) {
      return this.adapter.getPlayers(this.adapterState)
        .filter((player) => this.isAway(player.id) &&
          (this.adapter!.skipAway?.(this.adapterState, player.id, now) ?? null) !== null)
        .map(({ id, name }) => ({ id, name }))
    }
    const state = this.authority?.snapshot()
    const current = state?.players[state.current]
    return current && state.disconnectDeadline !== null && this.isAway(current.id)
      ? [{ id: current.id, name: current.name }]
      : []
  }

  /** Moves the game on for a player who has been away too long. */
  private skipLongAway(now: number): boolean {
    if (!this.adapter || this.adapterState === null) return false
    const players = this.adapter.getPlayers(this.adapterState)
    for (const player of players) {
      if (!this.isAway(player.id)) this.awaySince.delete(player.id)
      else if (!this.awaySince.has(player.id)) this.awaySince.set(player.id, now)
    }
    // With nobody left to play, the game waits rather than playing itself.
    if (players.every((player) => this.isAway(player.id))) return false
    for (const player of players) {
      if (now - (this.awaySince.get(player.id) ?? now) < AWAY_SKIP_MS) continue
      const next = this.adapter.skipAway?.(this.adapterState, player.id, now)
      if (!next) continue
      this.adapterState = next
      return true
    }
    return false
  }

  skipPlayer(playerId: string): void {
    this.schedule(async () => {
      if (!this.isAway(playerId)) return
      if (this.adapter && this.adapterState !== null) {
        const next = this.adapter.skipAway?.(this.adapterState, playerId, Date.now())
        if (!next) return
        this.adapterState = next
      } else if (!this.authority?.skipAway(playerId, Date.now())) return
      await this.publish()
    })
  }

  hostGameAction(payload: unknown): void {
    this.schedule(async () => {
      if (!this.adapter?.hostAction || this.adapterState === null) return
      const outcome = this.adapter.hostAction(this.adapterState, payload, Date.now())
      if (outcome.status === 'rejected') throw new Error(outcome.reason ?? 'The action was rejected.')
      this.adapterState = outcome.state
      await this.publish()
    })
  }

  private queueCheckpoint(write: () => Promise<unknown>): void {
    // Saving is best effort: the game carries on if it fails. Writes run in order so a clear is never undone.
    this.checkpointWrite = this.checkpointWrite.then(write).catch(() => undefined)
  }

  private clearSavedMatch(): void {
    this.queueCheckpoint(() => clearHostCheckpoint(this.room.id))
  }

  /** The running match in the same form as the saved copy, or null in the lobby. */
  matchPayload(): HostCheckpointPayload | null {
    if (this.adapter && this.adapterState !== null) {
      return {
        schemaVersion: 1,
        gameId: this.adapter.getGameId(this.adapterState),
        gameKey: this.adapter.id,
        round: 1,
        phase: this.adapter.getPhase(this.adapterState),
        turnRemainingMs: null,
        challengeRemainingMs: null,
        savedAt: Date.now(),
        participants: [...this.participantByUserId],
        ...(this.lastStart ? { start: this.lastStart } : {}),
        snapshot: this.adapterState as Record<string, unknown>,
      }
    }
    const state = this.authority?.snapshot()
    if (!state) return null
    return {
      schemaVersion: 1,
      gameId: state.gameId,
      round: state.round,
      phase: state.phase,
      turnRemainingMs: remainingMsFromDeadline(state.turnDeadline),
      challengeRemainingMs: remainingMsFromDeadline(state.challenge?.deadline),
      participants: [...this.participantByUserId],
      ...(this.lastStart ? { start: this.lastStart } : {}),
      snapshot: state as unknown as Record<string, unknown>,
    }
  }

  get generation(): number {
    return this.hostGeneration
  }

  private saveAdapterMatch(): void {
    if (!this.adapter || this.adapterState === null) return
    const version = this.adapter.getVersion(this.adapterState)
    const now = Date.now()
    // Timers run without a new version, and a restore counts on from savedAt, so refresh it too.
    const wait = version > this.lastSavedVersion ? CHECKPOINT_EVERY_MS : CHECKPOINT_REFRESH_MS
    if (now - this.lastSavedAt < wait) return
    if (this.adapter.getPhase(this.adapterState) === 'finished') return
    const payload: HostCheckpointPayload = {
      ...this.matchPayload()!,
      snapshot: (this.adapter.compactForCheckpoint?.(this.adapterState) ?? this.adapterState) as Record<string, unknown>,
    }
    this.lastSavedVersion = version
    this.lastSavedAt = now
    this.queueCheckpoint(() => saveHostCheckpoint(this.room.id, this.hostGeneration, version, payload))
  }

  private schedule(work: () => Promise<void>, key?: string): void {
    if (this.closed || (key && this.scheduled.has(key))) return
    if (key) this.scheduled.add(key)
    this.serial = this.serial.then(async () => {
      if (!this.closed) await work()
    }).catch((error: unknown) => {
      if (this.closed) return
      const text = message(error)
      // Background checks run again within seconds, so one failure is only worth a log line.
      const willRepeat = key !== undefined && key !== 'clock' && !/expired|not authorized/i.test(text)
      if (willRepeat) console.warn('A room check failed and will run again.', text)
      else this.listeners.onError(text)
    }).finally(() => {
      if (key) this.scheduled.delete(key)
    })
  }

  private status(key: string, connected: boolean, error?: Error): void {
    if (this.closed || this.retiring.has(key)) return
    const recovering = connected && this.down.has(key)
    if (connected) this.down.delete(key)
    else if (error instanceof ChannelClosedError && this.forget(key)) this.down.delete(key)
    else this.down.add(key)
    this.update()
    if (recovering && this.started) this.schedule(async () => {
      await this.refreshMembers()
      await this.publish()
    })
  }

  /** Lets the next member refresh open a new channel for this player in place of a closed one. */
  private forget(key: string): boolean {
    if (key.startsWith('in:')) return this.inbound.delete(key.slice(3))
    if (key.startsWith('out:')) return this.outbound.delete(key.slice(4))
    return false
  }

  /** The host's screen came back, so renew the room and tell everyone at once. */
  wake(): void {
    this.schedule(async () => {
      await heartbeat(this.room.id)
      await this.refreshMembers()
      await this.publish()
    }, 'wake')
  }

  /** With esume, the match is back in place before phones hear anything, so they stay in the game. */
  async connect(resume?: { payload: HostCheckpointPayload; generation: number }): Promise<void> {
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
    await subscribe(this.publicChannel, (connected, error) => this.status('public', connected, error), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    await subscribe(this.joinChannel, (connected, error) => this.status('join', connected, error), CONNECT_PATIENCE_MS)
    if (this.closed) throw new Error('The room was closed.')
    if (resume) this.restore(resume.payload, resume.generation)
    await this.refreshMembers()
    if (this.closed) throw new Error('The room was closed.')
    if (resume) this.syncConnections()
    this.started = true
    this.standings = await fetchRoomStandings(this.room)
    this.update()
    await this.publish()
    if (this.closed) throw new Error('The room was closed.')
    this.timers.push(startTicker(() => this.schedule(async () => {
      await heartbeat(this.room.id)
      const changed = await this.refreshMembers()
      await this.publish(changed ? 'all' : 'lobby')
    }, 'heartbeat'), 30000))
    this.timers.push(startTicker(() => this.schedule(async () => {
      const changed = await this.refreshMembers()
      await this.publish(changed ? 'all' : 'lobby')
    }, 'members'), 10000))
    this.timers.push(startTicker(() => this.schedule(async () => {
      if (this.adapter && this.adapterState !== null) {
        const now = Date.now()
        const res = this.adapter.advanceClock(this.adapterState, now)
        if (res.changed) this.adapterState = res.state
        const skipped = this.skipLongAway(now)
        if (res.changed || skipped) await this.publish()
        else this.saveAdapterMatch()
        return
      }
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
    const members = await fetchMembers(this.room)
    if (this.closed) throw new Error('The room was closed.')
    const activeMembers = members.filter((member) => !member.disqualified)
    const ids = new Set(activeMembers.map((member) => member.id))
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
    const changed = JSON.stringify(this.members) !== JSON.stringify(activeMembers)
    this.members = activeMembers
    if (changed) this.revision++
    for (const member of activeMembers) {
      if (!this.authority && !(this.adapter && this.adapterState !== null)) continue
      const candidates = [...(member.recoveryLineage ?? []), member.recoveredFrom].filter(
        (id): id is string => typeof id === 'string',
      )
      const previous = this.authority
        ? candidates.find((id) => this.authority!.snapshot().players.some((player) => player.id === id))
        : candidates.find((id) => this.adapter!.getPlayers(this.adapterState!).some((player) => player.id === id))
      if (!previous) continue
      const participantId = this.participantByUserId.get(previous)
      if (participantId) {
        this.participantByUserId.delete(previous)
        this.participantByUserId.set(member.id, participantId)
      }
      if (this.authority) this.authority.rebindPlayer(previous, member.id)
      else if (this.adapter && this.adapterState !== null) {
        this.adapterState = this.adapter.rebindPlayer(this.adapterState, previous, member.id)
      }
    }
    for (const member of members) {
      if (member.disqualified) continue
      if (this.closed) throw new Error('The room was closed.')
      if (member.id === this.room.hostUserId) continue
      if (this.inbound.has(member.id)) continue
      const input = channel(member.displayOnly
        ? displayTopic(this.room, member.id)
        : ingressTopic(this.room, member.id))
      this.inbound.set(member.id, input)
      input.on('presence', { event: 'sync' }, () => {
        const present = Object.keys(input.presenceState()).length > 0
        this.schedule(async () => {
          // A player who left is already gone from the room, so check before recording it.
          await this.refreshMembers()
          const current = this.members.find((entry) => entry.id === member.id)
          if (!current) return
          // Rejoining can mark the member connected before presence arrives, so check the game seat too.
          const players = this.authority?.snapshot().players ??
            (this.adapter && this.adapterState !== null ? this.adapter.getPlayers(this.adapterState) : [])
          const seat = players.find((player) => player.id === member.id)
          if (current.connected === present && (!seat || seat.connected === present)) return
          if (current.connected !== present) {
            await setPresence(this.room.id, member.id, present)
            await this.refreshMembers()
          }
          if (seat && this.authority) {
            this.authority.setConnection(member.id, present, Date.now())
          } else if (seat && this.adapter && this.adapterState !== null) {
            this.adapterState = this.adapter.setConnection(this.adapterState, member.id, present, Date.now())
          }
          await this.publish()
        })
      })
      if (!member.displayOnly) {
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
          if (action.action.type === 'GAME_ACTION') {
            const genericAction = action.action
            this.schedule(async () => {
              const stream = this.adapter?.isStreamAction?.(genericAction.payload) === true
              if (!stream) await this.refreshMembers()
              const current = this.members.find((entry) => entry.id === member.id)
              if (!current || !this.adapter || this.adapterState === null) return
              if (current.role !== 'player') return
              if (this.adapter.id !== genericAction.gameKey ||
                  this.adapter.getGameId(this.adapterState) !== action.gameId) return
              const dedupeKey = `${current.id}:${action.actionId}`
              if (this.seenAdapterActions.has(dedupeKey)) return
              const outcome = this.adapter.dispatch(this.adapterState, current.id, genericAction.payload, Date.now())
              this.seenAdapterActions.add(dedupeKey)
              this.adapterState = outcome.state
              if (stream) {
                if (outcome.status === 'accepted') await this.publish('stream')
                return
              }
              const output = this.outbound.get(current.id)
              if (output) await broadcast(output, 'room:action_result', {
                v: 1, roomId: this.room.id, event: 'room:action_result', gameId: action.gameId,
                actionId: action.actionId, status: outcome.status,
                version: this.adapter.getVersion(this.adapterState),
                reason: outcome.reason,
              })
              await this.publish()
            })
            return
          }
          const authority = this.authority
          if (!authority) return
          const cached = authority.cachedResult(member.id, action)
          if (cached) {
            if (this.allowSync(`retry:${member.id}:${action.actionId}`)) {
              this.schedule(async () => {
                const output = this.outbound.get(member.id)
                if (!output) return
                await broadcast(output, 'room:action_result', {
                  v: 1, roomId: this.room.id, event: 'room:action_result', gameId: action.gameId, ...cached,
                })
                await this.publish()
              })
            }
            return
          }
          this.schedule(async () => {
            await this.refreshMembers()
            const current = this.members.find((entry) => entry.id === member.id)
            if (!current || !this.authority) return
            const result = this.authority.dispatch(current.id, current.role, action, Date.now())
            if (result.status === 'accepted' && action.action.type === 'leave-match') {
              await disqualifyPlayer(this.room.id, current.id)
              await this.refreshMembers()
            }
            const output = this.outbound.get(current.id)
            if (output) await broadcast(output, 'room:action_result', {
              v: 1, roomId: this.room.id, event: 'room:action_result', gameId: action.gameId, ...result,
            })
            await this.publish()
          })
        })
      }
      // One player's bad connection must not hold up the room; it keeps retrying by itself.
      void subscribe(input, (connected, error) => this.status(`in:${member.id}`, connected, error)).catch(() => undefined)
    }
    this.update()
    return changed
  }

  private async openHands(): Promise<void> {
    if (this.adapter && this.adapterState !== null) {
      const gameId = this.adapter.getGameId(this.adapterState)
      for (const player of this.adapter.getPlayers(this.adapterState)) {
        if (player.id === this.room.hostUserId || this.outbound.has(player.id) ||
            !this.members.some((member) => member.id === player.id && member.role === 'player')) continue
        const output = channel(privateTopic(this.room, player.id, gameId))
        this.outbound.set(player.id, output)
        await subscribe(output, (connected, error) => this.status(`out:${player.id}`, connected, error))
          .catch(() => undefined)
      }
      return
    }
    if (!this.authority) return
    const game = this.authority.snapshot()
    for (const player of game.players) {
      if (player.id === this.room.hostUserId || this.outbound.has(player.id) ||
          !this.members.some((member) => member.id === player.id && member.role === 'player')) continue
      const output = channel(privateTopic(this.room, player.id, game.gameId))
      this.outbound.set(player.id, output)
      await subscribe(output, (connected, error) => this.status(`out:${player.id}`, connected, error))
          .catch(() => undefined)
    }
  }

  private async publish(mode: 'all' | 'lobby' | 'public' | 'stream' = 'all'): Promise<void> {
    if (this.closed) return
    if (this.adapter && this.adapterState !== null) {
      await this.openHands()
      const pub = this.publicState()!
      if (mode === 'stream') {
        await broadcast(this.publicChannel, 'game:public_state', {
          v: 1, roomId: this.room.id, event: 'game:public_state', state: pub,
        })
        this.update()
        return
      }
      if (pub.phase === 'finished') await this.settleFinishedGeneric(pub)
      const broadcasts: Array<Promise<void>> = [
        broadcast(this.publicChannel, 'room:lobby_state', {
          v: 1, roomId: this.room.id, event: 'room:lobby_state', revision: this.revision,
          gameId: pub.gameId,
          members: this.members.map(({
            recoveredFrom: _recoveredFrom,
            recoveryLineage: _recoveryLineage,
            disqualified: _disqualified,
            ...member
          }) => member),
        }),
        broadcast(this.publicChannel, 'room:standings', {
          v: 1, roomId: this.room.id, event: 'room:standings',
          revision: this.revision, standings: this.standings,
        }),
      ]
      if (mode !== 'lobby') {
        broadcasts.push(broadcast(this.publicChannel, 'game:public_state', {
          v: 1, roomId: this.room.id, event: 'game:public_state', state: pub,
        }))
        if (mode === 'all' && this.adapter.hasPrivateState) {
          for (const player of pub.players) {
            const output = this.outbound.get(player.id)
            if (!output) continue
            const priv = this.adapter.privateSnapshot(this.adapterState, player.id)
            if (!priv) continue
            broadcasts.push(broadcast(output, 'game:private_hand', {
              v: 1, roomId: this.room.id, event: 'game:private_hand',
              gameId: pub.gameId, playerId: player.id, data: priv,
            }))
          }
        }
      }
      await Promise.all(broadcasts)
      if (mode === 'all') this.saveAdapterMatch()
      this.update()
      return
    }
    const state = this.authority?.snapshot() ?? null
    if (state) await this.openHands()
    if (state?.phase === 'finished') await this.settleFinished(state)
    const broadcasts: Array<Promise<void>> = [
      broadcast(this.publicChannel, 'room:lobby_state', {
        v: 1, roomId: this.room.id, event: 'room:lobby_state', revision: this.revision,
        gameId: state?.gameId ?? null,
        members: this.members.map(({
          recoveredFrom: _recoveredFrom,
          recoveryLineage: _recoveryLineage,
          disqualified: _disqualified,
          ...member
        }) => member),
      }),
      broadcast(this.publicChannel, 'room:standings', {
        v: 1, roomId: this.room.id, event: 'room:standings',
        revision: this.revision, standings: this.standings,
      }),
    ]
    if (state && mode !== 'lobby') {
      broadcasts.push(broadcast(this.publicChannel, 'game:public_state', {
        v: 1, roomId: this.room.id, event: 'game:public_state', state: publicGame(state),
      }))
      if (mode === 'all') {
        for (const player of state.players) {
          const member = this.members.find((entry) => entry.id === player.id && entry.role === 'player')
          const output = this.outbound.get(player.id)
          if (!member || !output) continue
          const reveal = challengeRevealFor(state, player.id)
          broadcasts.push(broadcast(output, 'game:private_hand', {
            v: 1, roomId: this.room.id, event: 'game:private_hand', gameId: state.gameId,
            playerId: player.id, version: state.version,
            cards: encodeHand(state.hands[player.id]!, playableCardIds(state, player.id)),
            drawnCardId: state.drawnChoice?.playerId === player.id ? state.drawnChoice.card.id : null,
            challengeReveal: reveal ? { ...reveal, cards: encodeHand(reveal.cards, []) } : null,
          }))
        }
      }
    }
    await Promise.all(broadcasts)
    if (state && mode === 'all' && state.phase !== 'finished' && state.version > this.lastSavedVersion) {
      const payload = this.matchPayload()!

      this.lastSavedVersion = state.version
      this.queueCheckpoint(() => saveHostCheckpoint(this.room.id, this.hostGeneration, state.version, payload))
    }
    this.update()
  }

  private async settleFinishedGeneric(pub: GenericPublicState): Promise<void> {
    if (!this.adapter || this.adapterState === null) return
    if (this.settledMatches.has(pub.gameId) || this.settlingMatches.has(pub.gameId)) return
    // Draws and solo games are recorded without a winner.
    const winnerId = pub.players.length < 2 ? null : pub.winnerId
    const winnerParticipantId = winnerId === null ? null : this.participantByUserId.get(winnerId)
    if (winnerParticipantId === undefined) return
    const placements = this.adapter.getPlacements(this.adapterState).map((placement) => {
      const participantId = this.participantByUserId.get(placement.playerId)
      if (!participantId) throw new Error('The finished roster does not match the room roster.')
      return {
        participantId,
        placement: placement.disqualified ? null : placement.placement,
        disqualified: placement.disqualified,
        points: placement.points,
      }
    })
    const teamWon = this.adapter.teamWon?.(this.adapterState)
    const fingerprintBytes = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(JSON.stringify({
        gameKey: pub.gameKey, gameId: pub.gameId, winnerId, placements, walkover: pub.walkover, teamWon,
      })),
    )
    const fingerprint = [...new Uint8Array(fingerprintBytes)]
      .map((byte) => byte.toString(16).padStart(2, '0')).join('')
    this.settlingMatches.add(pub.gameId)
    this.resultStatus = 'saving'
    this.resultError = null
    this.update()
    try {
      if (teamWon === undefined) {
        await settleMatch(
          this.room.id, pub.gameId, winnerParticipantId, placements, fingerprint, pub.walkover, 'standard', pub.gameKey,
        )
      } else {
        await settleTeamMatch(this.room.id, pub.gameId, pub.gameKey, teamWon, placements, fingerprint)
      }
      this.standings = await fetchRoomStandings(this.room)
      this.settledMatches.add(pub.gameId)
      this.clearSavedMatch()
      this.revision++
      this.resultStatus = 'saved'
      this.update()
    } catch (error) {
      this.resultStatus = 'failed'
      this.resultError = message(error)
      this.update()
    } finally {
      this.settlingMatches.delete(pub.gameId)
    }
  }

  private async settleFinished(state: ReturnType<GameAuthority['snapshot']>): Promise<void> {
    if (this.settledMatches.has(state.gameId) || this.settlingMatches.has(state.gameId)) return
    if (state.winnerId === null) {
      this.resultStatus = 'saved'
      this.resultError = null
      this.settledMatches.add(state.gameId)
      this.clearSavedMatch()
      this.update()
      return
    }
    const winner = state.players.find((player) => player.id === state.winnerId)
    const winnerParticipantId = winner ? this.participantByUserId.get(winner.id) : undefined
    if (!winner || !winnerParticipantId) throw new Error('The finished roster does not match the room roster.')
    const placements = finalPlacements(state).map((placement) => {
      const participantId = this.participantByUserId.get(placement.playerId)
      if (!participantId) throw new Error('The finished roster does not match the room roster.')
      return {
        participantId,
        placement: placement.placement,
        disqualified: placement.disqualified,
        points: placement.points,
      }
    })
    const fingerprintBytes = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(JSON.stringify({
        gameId: state.gameId, winnerId: winner.id, placements, walkover: state.walkover,
      })),
    )
    const fingerprint = [...new Uint8Array(fingerprintBytes)]
      .map((byte) => byte.toString(16).padStart(2, '0')).join('')
    this.settlingMatches.add(state.gameId)
    this.resultStatus = 'saving'
    this.resultError = null
    this.update()
    try {
      await settleMatch(
        this.room.id, state.gameId, winnerParticipantId, placements, fingerprint, state.walkover, state.matchFormat, 'yuno',
      )
      this.standings = await fetchRoomStandings(this.room)
      this.settledMatches.add(state.gameId)
      this.clearSavedMatch()
      this.revision++
      this.resultStatus = 'saved'
      this.update()
    } catch (error) {
      this.resultStatus = 'failed'
      this.resultError = message(error)
      this.update()
      throw error
    } finally {
      this.settlingMatches.delete(state.gameId)
    }
  }

  start(gameId: string, input: GameSettings, publishHallOfFame = true): void {
    if (this.starting || this.authority || this.adapter) return
    this.publishHallOfFame = publishHallOfFame
    this.lastStart = { gameId, settings: input, publish: publishHallOfFame }
    this.starting = true
    this.resultStatus = 'idle'
    this.resultError = null
    this.update()
    this.schedule(async () => {
      try {
        if (this.authority || this.adapter) throw new Error('A game is already in progress.')
        const game = findGame(gameId)
        if (!game || game.status !== 'playable') throw new Error('Choose a playable game.')
        const settings = validateGameSettings(game.settings, input)
        const match = await startRoomGame(this.room, game.id)
        try {
          await setMatchPublish(this.room.id, match.gameId, this.publishHallOfFame)
        } catch {
          // Publication stays off (for example before the v14 migration is applied).
        }
        await this.refreshMembers()
        // Match the server, which freezes only connected, eligible players.
        const players = this.members
          .filter((member) => member.role === 'player' && member.connected && !member.disqualified)
          .map(({ id, name, color, avatarId, connected }) => ({ id, name, color, avatarId, connected }))
        const adapter = findGameAdapter(game.id)
        if (adapter) {
          if (players.length < adapter.minPlayers || players.length > adapter.maxPlayers) {
            throw new Error(`${adapter.name} requires ${adapter.minPlayers}–${adapter.maxPlayers} players.`)
          }
          const expectedPlayers = new Set(players.map((player) => player.id))
          if (match.roster.length !== expectedPlayers.size ||
              match.roster.some((entry) => !expectedPlayers.delete(entry.userId))) {
            throw new Error('The frozen match roster does not match the lobby.')
          }
          this.participantByUserId = new Map(match.roster.map((entry) => [entry.userId, entry.participantId]))
          this.seenAdapterActions.clear()
          this.adapter = adapter
          this.adapterState = adapter.createState(match.gameId, players, settings, Date.now())
          await this.openHands()
          this.revision++
          await this.publish()
          return
        }
        const timer = settings.turnSeconds === undefined || settings.turnSeconds === 'off'
          ? null
          : Number(settings.turnSeconds)
        if (timer !== null && timer !== 30 && timer !== 60 && timer !== 90) {
          throw new Error('The selected turn timer is invalid.')
        }
        const matchFormat = settings.matchFormat === 'quick-game' || settings.matchFormat === 'full-podium'
          ? settings.matchFormat
          : 'classic-500'

        const expectedPlayers = new Set(players.map((player) => player.id))
        if (match.roster.length !== expectedPlayers.size ||
            match.roster.some((entry) => !expectedPlayers.delete(entry.userId))) {
          throw new Error('The frozen match roster does not match the lobby.')
        }
        this.participantByUserId = new Map(match.roster.map((entry) => [entry.userId, entry.participantId]))
        const state = startGame(players, { turnSeconds: timer, matchFormat })
        state.gameId = match.gameId
        this.authority = new GameAuthority(state)
        await this.openHands()
        this.revision++
        await this.publish()
      } catch (error) {
        this.authority = null
        this.adapter = null
        this.adapterState = null
        this.seenAdapterActions.clear()
        this.participantByUserId = new Map()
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
      } finally {
        this.starting = false
        this.update()
      }
    })
  }

  dispatchGenericLocal(payload: unknown): void {
    this.schedule(async () => {
      if (!this.adapter || this.adapterState === null || !this.room.hostUserId || this.localPending) {
        throw new Error('The host player is not ready for an action.')
      }
      const member = this.members.find((entry) => entry.id === this.room.hostUserId)
      if (!member || member.role !== 'player') throw new Error('The host player seat is not available.')
      if (this.adapter.isStreamAction?.(payload)) {
        // A batch arriving just after the turn ended is simply dropped.
        const streamed = this.adapter.dispatch(this.adapterState, member.id, payload, Date.now())
        if (streamed.status === 'rejected') return
        this.adapterState = streamed.state
        await this.publish('stream')
        return
      }
      this.localPending = true
      this.update()
      try {
        const outcome = this.adapter.dispatch(this.adapterState, member.id, payload, Date.now())
        if (outcome.status === 'rejected') throw new Error(outcome.reason ?? 'The action was rejected.')
        this.adapterState = outcome.state
        await this.publish()
      } finally {
        this.localPending = false
        this.update()
      }
    })
  }

  dispatchLocal(action: GameAction): void {
    this.schedule(async () => {
      if (!this.authority || !this.room.hostUserId || this.localPending) {
        throw new Error('The host player is not ready for an action.')
      }
      const state = this.authority.snapshot()
      const member = this.members.find((entry) => entry.id === this.room.hostUserId)
      if (!member || member.role !== 'player') throw new Error('The host player seat is not available.')
      this.localPending = true
      this.update()
      try {
        const result = this.authority.dispatch(member.id, member.role, {
          actionId: crypto.randomUUID(),
          gameId: state.gameId,
          expectedVersion: state.version,
          action,
        }, Date.now())
        if (result.status === 'rejected') throw new Error(result.reason ?? 'The action was rejected.')
        if (action.type === 'leave-match') {
          await disqualifyPlayer(this.room.id, member.id)
          await this.refreshMembers()
        }
        await this.publish()
      } finally {
        this.localPending = false
        this.update()
      }
    })
  }

  notifyMemberRemoved(memberId: string): void {
    this.schedule(async () => {
      await broadcast(this.publicChannel, 'room:member_removed', {
        v: 1, roomId: this.room.id, event: 'room:member_removed', memberId,
      })
      await this.refreshMembers()
      await this.publish()
    })
  }

  private restore(checkpoint: HostCheckpointPayload, hostGeneration: number): void {
    const now = Date.now()
    this.hostGeneration = hostGeneration
    this.participantByUserId = new Map(checkpoint.participants ?? [])
    this.lastStart = checkpoint.start ?? null
    if (checkpoint.gameKey) {
      const adapter = findGameAdapter(checkpoint.gameKey)
      if (!adapter) throw new Error('The saved game is no longer available.')
      const state = shiftTimestamps(structuredClone(checkpoint.snapshot), now - (checkpoint.savedAt ?? now)) as unknown as {
        version: number
      }
      state.version += RESUME_VERSION_JUMP
      this.lastSavedVersion = state.version - 1
      this.adapter = adapter
      this.adapterState = state
    } else {
      const raw = structuredClone(checkpoint.snapshot) as unknown as GameState
      if (checkpoint.turnRemainingMs !== null) {
        raw.turnDeadline = rebuildDeadline(checkpoint.turnRemainingMs, now)
      }
      if (raw.challenge && checkpoint.challengeRemainingMs !== null) {
        raw.challenge = {
          ...raw.challenge,
          deadline: rebuildDeadline(checkpoint.challengeRemainingMs, now) ?? raw.challenge.deadline,
        }
      }
      this.lastSavedVersion = raw.version
      this.authority = new GameAuthority(raw)
    }
  }

  /** A restored game remembers who was connected when saved; bring it up to date. */
  private syncConnections(): void {
    const now = Date.now()
    if (this.adapter && this.adapterState !== null) {
      for (const player of this.adapter.getPlayers(this.adapterState)) {
        const connected = !this.isAway(player.id)
        if (player.connected !== connected) {
          this.adapterState = this.adapter.setConnection(this.adapterState, player.id, connected, now)
        }
      }
      return
    }
    for (const player of this.authority?.snapshot().players ?? []) {
      const connected = !this.isAway(player.id)
      if (player.connected !== connected) this.authority!.setConnection(player.id, connected, now)
    }
  }

  requestSync(): void {
    this.schedule(async () => {
      await this.refreshMembers()
      await this.publish()
    })
  }

  nextRound(): void {
    if (this.transitioning || this.authority?.snapshot().phase !== 'round-ended') return
    this.transitioning = true
    this.update()
    this.schedule(async () => {
      try {
        if (!this.authority) throw new Error('There is no game to continue.')
        this.authority.replace(startNextRound(this.authority.snapshot(), Date.now()))
        this.revision++
        await this.publish()
      } finally {
        this.transitioning = false
        this.update()
      }
    })
  }

  lobby(): void {
    if (this.transitioning) return
    this.transitioning = true
    this.update()
    this.schedule(async () => {
      try {
        await returnToLobby(this.room.id)
        this.clearSavedMatch()
        await this.checkpointWrite
        this.lastSavedVersion = -1
        this.awaySince.clear()
        this.authority = null
        this.adapter = null
        this.adapterState = null
        this.seenAdapterActions.clear()
        this.participantByUserId = new Map()
        this.resultStatus = 'idle'
        this.resultError = null
        for (const [id, output] of this.outbound) {
          this.outbound.delete(id)
          await this.remove(output, `out:${id}`)
        }
        this.revision++
        await this.refreshMembers()
        await this.publish()
      } finally {
        this.transitioning = false
        this.update()
      }
    })
  }

  /** Starts the finished game again with the same settings and whoever is connected now. */
  playAgain(): void {
    const last = this.lastStart
    if (!last || this.transitioning || this.starting) return
    this.lobby()
    this.schedule(async () => this.start(last.gameId, last.settings, last.publish))
  }

  async disconnect(endRoom: boolean): Promise<void> {
    this.closed = true
    this.timers.forEach((stop) => stop())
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
