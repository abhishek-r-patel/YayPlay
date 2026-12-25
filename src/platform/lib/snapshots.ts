import { COLORS } from '../../games/color-clash/types'
import type { Card, Color, Player, PublicGame } from '../../games/color-clash/types'
import { decodeHand } from '../../games/color-clash/wire'
import type { Member, PrivateHand } from '../types/room'
import { parseMembers } from './hostRoom'
import { validatePayloadSize } from './realtime'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const GAME_KEYS = [
  'gameId', 'version', 'players', 'activeColor', 'direction', 'current', 'phase',
  'callPlayerId', 'callDeadline', 'winnerId', 'turnDurationMs', 'turnDeadline',
  'disconnectDeadline', 'counts', 'topCard', 'drawCount',
]

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function exact(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => key in value)
}

function id(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

function count(value: unknown, maximum: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum
}

function timestamp(value: unknown): value is number | null {
  return value === null || count(value, Number.MAX_SAFE_INTEGER)
}

function color(value: unknown): value is Color {
  return COLORS.some((entry) => entry === value)
}

function parseCard(value: unknown): Card {
  if (!record(value) || !id(value.id) || typeof value.kind !== 'string') throw new Error('Invalid public card.')
  if ((value.kind === 'wild' || value.kind === 'wild4') &&
      exact(value, ['id', 'kind', 'color']) && value.color === null) {
    return { id: value.id, kind: value.kind, color: null }
  }
  if (!color(value.color)) throw new Error('Invalid public card.')
  if (value.kind === 'number' && exact(value, ['id', 'kind', 'color', 'value']) && count(value.value, 9)) {
    return { id: value.id, kind: 'number', color: value.color, value: value.value }
  }
  if ((value.kind === 'skip' || value.kind === 'reverse' || value.kind === 'draw2') &&
      exact(value, ['id', 'kind', 'color'])) {
    return { id: value.id, kind: value.kind, color: value.color }
  }
  throw new Error('Invalid public card.')
}

function parsePlayers(value: unknown): Player[] {
  if (!Array.isArray(value) || value.length < 2 || value.length > 10) throw new Error('Invalid game players.')
  const seen = new Set<string>()
  return value.map((entry: unknown): Player => {
    if (!record(entry) || !exact(entry, ['id', 'name', 'color', 'connected']) || !id(entry.id) ||
        seen.has(entry.id) || typeof entry.name !== 'string' || entry.name.trim() !== entry.name ||
        [...entry.name].length < 1 || [...entry.name].length > 24 ||
        typeof entry.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(entry.color) ||
        typeof entry.connected !== 'boolean') throw new Error('Invalid game players.')
    seen.add(entry.id)
    return { id: entry.id, name: entry.name, color: entry.color, connected: entry.connected }
  })
}

export function parsePublicGame(value: unknown): PublicGame {
  if (!record(value) || !exact(value, GAME_KEYS) || !id(value.gameId) ||
      !count(value.version, Number.MAX_SAFE_INTEGER) || !color(value.activeColor) ||
      (value.direction !== 1 && value.direction !== -1) ||
      (value.phase !== 'turn' && value.phase !== 'call' && value.phase !== 'finished') ||
      !timestamp(value.callDeadline) || !timestamp(value.turnDeadline) || !timestamp(value.disconnectDeadline) ||
      (value.turnDurationMs !== null && value.turnDurationMs !== 30000 &&
        value.turnDurationMs !== 60000 && value.turnDurationMs !== 90000) ||
      (value.callPlayerId !== null && !id(value.callPlayerId)) ||
      (value.winnerId !== null && !id(value.winnerId)) ||
      !count(value.drawCount, 108) || !record(value.counts)) throw new Error('Invalid public game.')
  const players = parsePlayers(value.players)
  if (!count(value.current, players.length - 1) ||
      (value.callPlayerId !== null && !players.some((player) => player.id === value.callPlayerId)) ||
      (value.winnerId !== null && !players.some((player) => player.id === value.winnerId)) ||
      (value.phase === 'call' ? value.callPlayerId === null || value.callDeadline === null :
        value.callPlayerId !== null || value.callDeadline !== null) ||
      (value.phase === 'finished') !== (value.winnerId !== null) ||
      Object.keys(value.counts).length !== players.length) throw new Error('Invalid public game.')
  const counts: Record<string, number> = {}
  for (const player of players) {
    const cards = value.counts[player.id]
    if (!count(cards, 108)) throw new Error('Invalid public game.')
    counts[player.id] = cards
  }
  return {
    gameId: value.gameId, version: value.version, players, activeColor: value.activeColor,
    direction: value.direction, current: value.current, phase: value.phase,
    callPlayerId: value.callPlayerId, callDeadline: value.callDeadline, winnerId: value.winnerId,
    turnDurationMs: value.turnDurationMs, turnDeadline: value.turnDeadline,
    disconnectDeadline: value.disconnectDeadline, counts, topCard: parseCard(value.topCard),
    drawCount: value.drawCount,
  }
}

export type LobbySnapshot = { revision: number; gameId: string | null; members: Member[] }

export function parseLobbySnapshot(value: unknown, roomId: string): LobbySnapshot {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'revision', 'gameId', 'members']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'room:lobby_state' ||
      !count(value.revision, Number.MAX_SAFE_INTEGER) || (value.gameId !== null && !id(value.gameId)) ||
      !Array.isArray(value.members) || value.members.some((member: unknown) =>
        !record(member) || !exact(member, ['id', 'name', 'color', 'role', 'requestedRole', 'connected']))) {
    throw new Error('Invalid lobby update.')
  }
  return { revision: value.revision, gameId: value.gameId, members: parseMembers(value.members) }
}

export function parseGameSnapshot(value: unknown, roomId: string): PublicGame {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'state']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'game:public_state') {
    throw new Error('Invalid game update.')
  }
  return parsePublicGame(value.state)
}

export function parsePrivateHand(value: unknown, roomId: string, playerId: string): PrivateHand {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'gameId', 'playerId', 'version', 'cards']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'game:private_hand' ||
      value.playerId !== playerId || !id(value.gameId) || !count(value.version, Number.MAX_SAFE_INTEGER)) {
    throw new Error('Invalid private hand.')
  }
  const hand = decodeHand(value.cards)
  return { gameId: value.gameId, version: value.version, ...hand }
}
