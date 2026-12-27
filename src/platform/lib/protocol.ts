import { COLORS } from '../../games/yuno/types'
import type { Color, GameAction } from '../../games/yuno/types'
import type { ActionResult } from '../../games/yuno/authority'
import { validatePayloadSize } from './realtime'

export type InboundAction = {
  actionId: string
  gameId: string
  expectedVersion: number
  action: GameAction
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function keysOnly(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key))
}

function isColor(value: unknown): value is Color {
  return COLORS.some((color) => color === value)
}

export function parseActionEnvelope(value: unknown, roomId: string): InboundAction {
  validatePayloadSize(value)
  if (!isRecord(value) || !keysOnly(value, ['v', 'roomId', 'event', 'gameId', 'actionId', 'expectedVersion', 'action']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'game:action' ||
      typeof value.gameId !== 'string' || !UUID.test(value.gameId) ||
      typeof value.actionId !== 'string' || !UUID.test(value.actionId) ||
      typeof value.expectedVersion !== 'number' || !Number.isSafeInteger(value.expectedVersion) || value.expectedVersion < 0 ||
      !isRecord(value.action)) throw new Error('Invalid game action.')
  const action = value.action
  let parsed: GameAction
  if ((action.type === 'DRAW_CARD' || action.type === 'CALL_LAST_CARD' || action.type === 'CATCH_LAST_CARD' ||
      action.type === 'KEEP_DRAWN' || action.type === 'ACCEPT_DRAW_FOUR' ||
      action.type === 'CHALLENGE_DRAW_FOUR' || action.type === 'DISMISS_CHALLENGE' ||
      action.type === 'LEAVE_MATCH') &&
      keysOnly(action, ['type'])) {
    const type = {
      DRAW_CARD: 'draw', CALL_LAST_CARD: 'call', CATCH_LAST_CARD: 'catch', KEEP_DRAWN: 'keep-drawn',
      ACCEPT_DRAW_FOUR: 'accept-draw-four', CHALLENGE_DRAW_FOUR: 'challenge-draw-four',
      DISMISS_CHALLENGE: 'dismiss-challenge', LEAVE_MATCH: 'leave-match',
    } as const
    parsed = { type: type[action.type] }
  } else if (action.type === 'PLAY_CARD' && keysOnly(action, ['type', 'cardId', 'color']) &&
      typeof action.cardId === 'string' && UUID.test(action.cardId) &&
      (action.color === undefined || isColor(action.color))) {
    parsed = action.color === undefined
      ? { type: 'play', cardId: action.cardId }
      : { type: 'play', cardId: action.cardId, color: action.color }
  } else if ((action.type === 'CHOOSE_COLOR' || action.type === 'PLAY_DRAWN') &&
      keysOnly(action, ['type', 'color']) &&
      (action.type === 'CHOOSE_COLOR' ? isColor(action.color) : action.color === undefined || isColor(action.color))) {
    parsed = action.type === 'CHOOSE_COLOR'
      ? { type: 'choose-color', color: action.color as Color }
      : { type: 'play-drawn', ...(action.color === undefined ? {} : { color: action.color as Color }) }
  } else {
    throw new Error('Invalid game action.')
  }
  return { actionId: value.actionId, gameId: value.gameId, expectedVersion: value.expectedVersion, action: parsed }
}

export function isSyncRequest(value: unknown, roomId: string): boolean {
  validatePayloadSize(value)
  return isRecord(value) && keysOnly(value, ['v', 'roomId', 'event']) &&
    value.v === 1 && value.roomId === roomId && value.event === 'room:sync_request'
}

export function actionPayload(roomId: string, gameId: string, actionId: string, expectedVersion: number, action: GameAction) {
  const wireAction = action.type === 'play'
    ? { type: 'PLAY_CARD', cardId: action.cardId, ...(action.color === undefined ? {} : { color: action.color }) }
    : action.type === 'choose-color'
      ? { type: 'CHOOSE_COLOR', color: action.color }
      : action.type === 'play-drawn'
        ? { type: 'PLAY_DRAWN', ...(action.color === undefined ? {} : { color: action.color }) }
        : {
            type: {
              draw: 'DRAW_CARD', call: 'CALL_LAST_CARD', catch: 'CATCH_LAST_CARD', 'keep-drawn': 'KEEP_DRAWN',
              'accept-draw-four': 'ACCEPT_DRAW_FOUR', 'challenge-draw-four': 'CHALLENGE_DRAW_FOUR',
              'dismiss-challenge': 'DISMISS_CHALLENGE', 'leave-match': 'LEAVE_MATCH',
            }[action.type],
          }
  const payload = { v: 1, roomId, event: 'game:action', gameId, actionId, expectedVersion, action: wireAction }
  parseActionEnvelope(payload, roomId)
  return payload
}

export function parseActionResult(value: unknown, roomId: string, gameId: string): ActionResult {
  validatePayloadSize(value)
  if (!isRecord(value) || !keysOnly(value, ['v', 'roomId', 'event', 'gameId', 'actionId', 'status', 'version', 'reason']) ||
      Object.keys(value).length !== 8 || value.v !== 1 || value.roomId !== roomId ||
      value.event !== 'room:action_result' || value.gameId !== gameId ||
      typeof value.actionId !== 'string' || !UUID.test(value.actionId) ||
      (value.status !== 'accepted' && value.status !== 'rejected') ||
      typeof value.version !== 'number' || !Number.isSafeInteger(value.version) || value.version < 0 ||
      (value.reason !== null && (typeof value.reason !== 'string' || value.reason.length > 200)) ||
      (value.status === 'accepted' && value.reason !== null) ||
      (value.status === 'rejected' && (typeof value.reason !== 'string' || value.reason.length === 0))) {
    throw new Error('Invalid action result.')
  }
  return { actionId: value.actionId, status: value.status, version: value.version, reason: value.reason }
}
