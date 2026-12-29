import { COLORS } from '../../games/yuno/types'
import type { Color, GameAction } from '../../games/yuno/types'
import type { ActionResult } from '../../games/yuno/authority'
import type { GenericActionEnvelope } from '../../games/adapter'
import { isGenericActionEnvelope } from '../../games/adapter'
import { validatePayloadSize } from './realtime'

export type InboundAction = {
  actionId: string
  gameId: string
  expectedVersion: number
  action: GameAction | GenericActionEnvelope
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
  let parsed: GameAction | GenericActionEnvelope
  if (isGenericActionEnvelope(action) && keysOnly(action as unknown as Record<string, unknown>, ['type', 'gameKey', 'payload'])) {
    return {
      actionId: value.actionId,
      gameId: value.gameId,
      expectedVersion: value.expectedVersion,
      action: { type: 'GAME_ACTION', gameKey: action.gameKey, payload: action.payload },
    }
  }
  const yunoAction = action as Record<string, unknown>
  if ((yunoAction.type === 'DRAW_CARD' || yunoAction.type === 'CALL_LAST_CARD' || yunoAction.type === 'CATCH_LAST_CARD' ||
      yunoAction.type === 'KEEP_DRAWN' || yunoAction.type === 'ACCEPT_DRAW_FOUR' ||
      yunoAction.type === 'CHALLENGE_DRAW_FOUR' || yunoAction.type === 'DISMISS_CHALLENGE' ||
      yunoAction.type === 'LEAVE_MATCH') &&
      keysOnly(yunoAction, ['type'])) {
    const type = {
      DRAW_CARD: 'draw', CALL_LAST_CARD: 'call', CATCH_LAST_CARD: 'catch', KEEP_DRAWN: 'keep-drawn',
      ACCEPT_DRAW_FOUR: 'accept-draw-four', CHALLENGE_DRAW_FOUR: 'challenge-draw-four',
      DISMISS_CHALLENGE: 'dismiss-challenge', LEAVE_MATCH: 'leave-match',
    } as const
    parsed = { type: type[yunoAction.type] }
  } else if (yunoAction.type === 'PLAY_CARD' && keysOnly(yunoAction, ['type', 'cardId', 'color']) &&
      typeof yunoAction.cardId === 'string' && UUID.test(yunoAction.cardId) &&
      (yunoAction.color === undefined || isColor(yunoAction.color))) {
    parsed = yunoAction.color === undefined
      ? { type: 'play', cardId: yunoAction.cardId }
      : { type: 'play', cardId: yunoAction.cardId, color: yunoAction.color }
  } else if ((yunoAction.type === 'CHOOSE_COLOR' || yunoAction.type === 'PLAY_DRAWN') &&
      keysOnly(yunoAction, ['type', 'color']) &&
      (yunoAction.type === 'CHOOSE_COLOR' ? isColor(yunoAction.color) : yunoAction.color === undefined || isColor(yunoAction.color))) {
    parsed = yunoAction.type === 'CHOOSE_COLOR'
      ? { type: 'choose-color', color: yunoAction.color as Color }
      : { type: 'play-drawn', ...(yunoAction.color === undefined ? {} : { color: yunoAction.color as Color }) }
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

export function actionPayload(roomId: string, gameId: string, actionId: string, expectedVersion: number, action: GameAction | GenericActionEnvelope) {
  const wireAction = action.type === 'GAME_ACTION'
    ? action
    : action.type === 'play'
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
