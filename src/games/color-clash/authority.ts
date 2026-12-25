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
  if ((action.type === 'draw' || action.type === 'call') && Object.keys(action).length === 1) {
    parsed = { type: action.type }
  } else if (action.type === 'play' && Object.keys(action).every((key) => ['type', 'cardId', 'color'].includes(key)) &&
      typeof action.cardId === 'string' && UUID.test(action.cardId) &&
      (action.color === undefined || isColor(action.color))) {
    parsed = action.color === undefined
      ? { type: 'play', cardId: action.cardId }
      : { type: 'play', cardId: action.cardId, color: action.color }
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

  advanceClock(now: number): void {
    this.state = tick(this.state, now)
  }

  setConnection(playerId: string, connected: boolean, now: number): void {
    this.state = setPlayerConnection(this.state, playerId, connected, now)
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
        !(message.action.type === 'call' && this.state.phase === 'call' && message.expectedVersion <= this.state.version)) {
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
