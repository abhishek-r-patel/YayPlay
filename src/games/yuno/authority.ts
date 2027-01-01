import { applyAction, setPlayerConnection, tick } from './logic'
import { COLORS } from './types'
import type { Color, GameAction, GameState } from './types'

type ActionMessage = {
  actionId: string
  gameId: string
  expectedVersion: number
  action: GameAction
}

export type ActionResult = {
  actionId: string
  status: 'accepted' | 'rejected'
  version: number
  reason: string | null
}

type CachedAction = { fingerprint: string; result: ActionResult }
type Bucket = { tokens: number; updatedAt: number }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isColor(value: unknown): value is Color {
  return COLORS.some((color) => color === value)
}

function parseActionMessage(value: unknown): ActionMessage {
  if (!isRecord(value) || Object.keys(value).some((key) => !['actionId', 'gameId', 'expectedVersion', 'action'].includes(key)) ||
      typeof value.actionId !== 'string' || !UUID.test(value.actionId) ||
      typeof value.gameId !== 'string' || !UUID.test(value.gameId) ||
      typeof value.expectedVersion !== 'number' || !Number.isSafeInteger(value.expectedVersion) || value.expectedVersion < 0 ||
      !isRecord(value.action)) throw new Error('Invalid action message.')
  const action = value.action
  let parsed: GameAction
  if ((action.type === 'draw' || action.type === 'call' || action.type === 'catch' ||
      action.type === 'keep-drawn' || action.type === 'accept-draw-four' ||
      action.type === 'challenge-draw-four' || action.type === 'dismiss-challenge' ||
      action.type === 'leave-match') &&
      Object.keys(action).length === 1) {
    parsed = { type: action.type }
  } else if (action.type === 'play' && Object.keys(action).every((key) => ['type', 'cardId', 'color'].includes(key)) &&
      typeof action.cardId === 'string' && UUID.test(action.cardId) &&
      (action.color === undefined || isColor(action.color))) {
    parsed = action.color === undefined
      ? { type: 'play', cardId: action.cardId }
      : { type: 'play', cardId: action.cardId, color: action.color }
  } else if ((action.type === 'choose-color' || action.type === 'play-drawn') &&
      Object.keys(action).every((key) => ['type', 'color'].includes(key)) &&
      (action.type === 'play-drawn' ? action.color === undefined || isColor(action.color) : isColor(action.color))) {
    parsed = action.type === 'choose-color'
      ? { type: 'choose-color', color: action.color as Color }
      : { type: 'play-drawn', ...(action.color === undefined ? {} : { color: action.color as Color }) }
  } else {
    throw new Error('Invalid action message.')
  }
  return { actionId: value.actionId, gameId: value.gameId, expectedVersion: value.expectedVersion, action: parsed }
}

export class GameAuthority {
  private state: GameState
  private readonly actions = new Map<string, CachedAction>()
  private readonly buckets = new Map<string, Bucket>()

  constructor(state: GameState) {
    this.state = structuredClone(state)
  }

  snapshot(): GameState {
    return structuredClone(this.state)
  }

  replace(state: GameState): void {
    this.state = structuredClone(state)
  }

  advanceClock(now: number): void {
    this.state = tick(this.state, now)
  }

  /** Runs the away-player timeout now instead of waiting it out. */
  skipAway(playerId: string, now: number): boolean {
    if (this.state.players[this.state.current]?.id !== playerId || this.state.disconnectDeadline === null) return false
    this.state = { ...this.state, disconnectDeadline: now }
    this.advanceClock(now)
    return true
  }

  setConnection(playerId: string, connected: boolean, now: number): void {
    this.state = setPlayerConnection(this.state, playerId, connected, now)
  }

  rebindPlayer(oldPlayerId: string, newPlayerId: string): void {
    if (oldPlayerId === newPlayerId || !this.state.players.some((player) => player.id === oldPlayerId)) return
    if (this.state.players.some((player) => player.id === newPlayerId)) {
      throw new Error('The recovered identity is already a player.')
    }
    const next = structuredClone(this.state)
    next.players = next.players.map((player) => player.id === oldPlayerId ? { ...player, id: newPlayerId } : player)
    next.hands[newPlayerId] = next.hands[oldPlayerId]!
    delete next.hands[oldPlayerId]
    next.scores[newPlayerId] = next.scores[oldPlayerId] ?? 0
    delete next.scores[oldPlayerId]
    next.eligiblePlayerIds = next.eligiblePlayerIds.map((id) => id === oldPlayerId ? newPlayerId : id)
    next.dqPlayerIds = next.dqPlayerIds.map((id) => id === oldPlayerId ? newPlayerId : id)
    next.finishedOrder = next.finishedOrder.map((id) => id === oldPlayerId ? newPlayerId : id)
    if (next.drawnChoice?.playerId === oldPlayerId) next.drawnChoice.playerId = newPlayerId
    if (next.lastCard?.playerId === oldPlayerId) next.lastCard.playerId = newPlayerId
    if (next.challenge) {
      if (next.challenge.actorId === oldPlayerId) next.challenge.actorId = newPlayerId
      if (next.challenge.targetId === oldPlayerId) next.challenge.targetId = newPlayerId
    }
    if (next.challengeReveal?.[oldPlayerId]) {
      next.challengeReveal[newPlayerId] = next.challengeReveal[oldPlayerId]!
      delete next.challengeReveal[oldPlayerId]
    }
    if (next.challengeReveal) {
      for (const reveal of Object.values(next.challengeReveal)) {
        if (reveal.challengedPlayerId === oldPlayerId) reveal.challengedPlayerId = newPlayerId
      }
    }
    if (next.roundWinnerId === oldPlayerId) next.roundWinnerId = newPlayerId
    if (next.winnerId === oldPlayerId) next.winnerId = newPlayerId
    next.version++
    this.state = next
    for (const key of [...this.actions.keys()]) if (key.startsWith(`${oldPlayerId}:`)) this.actions.delete(key)
    this.buckets.delete(oldPlayerId)
  }

  cachedResult(actorId: string, input: unknown): ActionResult | null {
    const message = parseActionMessage(input)
    const cached = this.actions.get(`${actorId}:${message.actionId}`)
    if (!cached) return null
    const fingerprint = JSON.stringify([message.gameId, message.expectedVersion, message.action])
    return cached.fingerprint === fingerprint ? cached.result : {
      actionId: message.actionId, status: 'rejected', version: this.state.version,
      reason: 'Action ID was reused with different data.',
    }
  }

  rejectRateLimited(actorId: string, input: unknown): ActionResult {
    const message = parseActionMessage(input)
    const cached = this.cachedResult(actorId, message)
    if (cached) return cached
    const result: ActionResult = {
      actionId: message.actionId, status: 'rejected', version: this.state.version,
      reason: 'Too many actions. Please try again.',
    }
    this.actions.set(`${actorId}:${message.actionId}`, {
      fingerprint: JSON.stringify([message.gameId, message.expectedVersion, message.action]), result,
    })
    return result
  }

  // The caller must verify identity and role from the private channel and current membership.
  dispatch(actorId: string, role: 'player' | 'spectator', input: unknown, now: number): ActionResult {
    const message = parseActionMessage(input)
    this.advanceClock(now)
    const reject = (reason: string): ActionResult => ({
      actionId: message.actionId, status: 'rejected', version: this.state.version, reason,
    })
    if (role !== 'player' || !this.state.players.some((player) => player.id === actorId)) {
      return reject('Only a current player can take a game action.')
    }
    const cached = this.cachedResult(actorId, message)
    if (cached) return cached

    const bucket = this.buckets.get(actorId) ?? { tokens: 4, updatedAt: now }
    bucket.tokens = Math.min(4, bucket.tokens + Math.max(0, now - bucket.updatedAt) * 2 / 1000)
    bucket.updatedAt = Math.max(bucket.updatedAt, now)
    if (bucket.tokens < 1) {
      this.buckets.set(actorId, bucket)
      return this.rejectRateLimited(actorId, message)
    }
    bucket.tokens--
    this.buckets.set(actorId, bucket)

    const key = `${actorId}:${message.actionId}`
    const fingerprint = JSON.stringify([message.gameId, message.expectedVersion, message.action])
    let result: ActionResult
    if (message.gameId !== this.state.gameId) {
      result = reject('This game is no longer active.')
    } else if (message.expectedVersion !== this.state.version &&
        !(message.action.type === 'call' && this.state.phase === 'turn' &&
          message.expectedVersion <= this.state.version)) {
      result = reject('The game state changed. Please sync and try again.')
    } else {
      try {
        this.state = applyAction(this.state, actorId, message.action, now)
        result = { actionId: message.actionId, status: 'accepted', version: this.state.version, reason: null }
      } catch (error) {
        if (!(error instanceof Error)) throw error
        result = reject(error.message)
      }
    }
    this.actions.set(key, { fingerprint, result })
    return result
  }
}
