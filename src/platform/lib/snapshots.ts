import { COLORS, MATCH_FORMATS } from '../../games/yuno/types'
import type { Card, ChallengeReveal, Color, MatchFormat, Player, PublicGame } from '../../games/yuno/types'
import { decodeHand } from '../../games/yuno/wire'
import { isGenericPrivateState, isGenericPublicState } from '../../games/adapter'
import type { GenericPrivateState, GenericPublicState } from '../../games/adapter'
import type { Member, PrivateHand, RoomStanding } from '../types/room'
import { parseMembers } from './hostRoom'
import { validatePayloadSize } from './realtime'
import { DEFAULT_AVATAR_ID, isAvatarId } from './avatars'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const GAME_KEYS = [
  'gameId', 'version', 'round', 'dealer', 'matchFormat', 'finishedOrder', 'players', 'eligiblePlayerIds', 'scores', 'dqPlayerIds',
  'activeColor', 'direction', 'current', 'phase', 'lastCardPlayerId', 'roundWinnerId',
  'roundPoints', 'winnerId', 'walkover', 'turnDurationMs', 'turnDeadline', 'disconnectDeadline',
  'counts', 'topCard', 'drawCount', 'challengePlayerId', 'challengeDeadline', 'drawnCardPlayable',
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
    if (!record(entry) || !(exact(entry, ['id', 'name', 'color', 'connected']) ||
        exact(entry, ['id', 'name', 'color', 'avatarId', 'connected'])) || !id(entry.id) ||
        seen.has(entry.id) || typeof entry.name !== 'string' || entry.name.trim() !== entry.name ||
        [...entry.name].length < 1 || [...entry.name].length > 24 ||
        typeof entry.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(entry.color) ||
        ('avatarId' in entry && !isAvatarId(entry.avatarId)) ||
        typeof entry.connected !== 'boolean') throw new Error('Invalid game players.')
    seen.add(entry.id)
    return {
      id: entry.id, name: entry.name, color: entry.color,
      avatarId: 'avatarId' in entry && isAvatarId(entry.avatarId) ? entry.avatarId : DEFAULT_AVATAR_ID,
      connected: entry.connected,
    }
  })
}

export function parsePublicGame(value: unknown): PublicGame {
  if (!record(value) || !exact(value, GAME_KEYS) || !id(value.gameId) ||
      !MATCH_FORMATS.includes(value.matchFormat as MatchFormat) ||
      !Array.isArray(value.finishedOrder) ||
      !value.finishedOrder.every((entry): entry is string => typeof entry === 'string' && id(entry)) ||
      !count(value.version, Number.MAX_SAFE_INTEGER) || !color(value.activeColor) ||
      (value.direction !== 1 && value.direction !== -1) ||
      !['opening', 'turn', 'draw-choice', 'challenge', 'round-ended', 'finished'].includes(String(value.phase)) ||
      !timestamp(value.challengeDeadline) || !timestamp(value.turnDeadline) || !timestamp(value.disconnectDeadline) ||
      (value.turnDurationMs !== null && value.turnDurationMs !== 30000 &&
        value.turnDurationMs !== 60000 && value.turnDurationMs !== 90000) ||
      (value.challengePlayerId !== null && !id(value.challengePlayerId)) ||
      (value.lastCardPlayerId !== null && !id(value.lastCardPlayerId)) ||
      (value.roundWinnerId !== null && !id(value.roundWinnerId)) ||
      (value.winnerId !== null && !id(value.winnerId)) ||
      typeof value.drawnCardPlayable !== 'boolean' || typeof value.walkover !== 'boolean' ||
      !count(value.round, 10_000) || !count(value.roundPoints, 1_000_000) ||
      !Array.isArray(value.eligiblePlayerIds) || !Array.isArray(value.dqPlayerIds) ||
      !record(value.scores) || !count(value.drawCount, 108) || !record(value.counts)) throw new Error('Invalid public game.')
  const players = parsePlayers(value.players)
  if (!count(value.current, players.length - 1) ||
      (value.challengePlayerId !== null && !players.some((player) => player.id === value.challengePlayerId)) ||
      (value.lastCardPlayerId !== null && !players.some((player) => player.id === value.lastCardPlayerId)) ||
      (value.roundWinnerId !== null && !players.some((player) => player.id === value.roundWinnerId)) ||
      (value.winnerId !== null && !players.some((player) => player.id === value.winnerId)) ||
      (value.phase === 'challenge' ? value.challengePlayerId === null || value.challengeDeadline === null :
        value.challengePlayerId !== null || value.challengeDeadline !== null) ||
      (value.phase === 'round-ended' && value.roundWinnerId === null) ||
      (value.phase !== 'round-ended' && value.phase !== 'finished' && value.roundWinnerId !== null) ||
      Object.keys(value.counts).length !== players.length) throw new Error('Invalid public game.')
  const counts: Record<string, number> = {}
  for (const player of players) {
    const cards = value.counts[player.id]
    if (!count(cards, 108)) throw new Error('Invalid public game.')
    counts[player.id] = cards
  }
  const eligiblePlayerIds = value.eligiblePlayerIds
  const dqPlayerIds = value.dqPlayerIds
  if (!eligiblePlayerIds.every((entry): entry is string => typeof entry === 'string' && id(entry)) ||
      !dqPlayerIds.every((entry): entry is string => typeof entry === 'string' && id(entry)) ||
      eligiblePlayerIds.some((entry) => !players.some((player) => player.id === entry)) ||
      dqPlayerIds.some((entry) => !players.some((player) => player.id === entry)) ||
      !count(value.dealer, players.length - 1)) throw new Error('Invalid public game.')
  const scores: Record<string, number> = {}
  for (const player of players) {
    const points = value.scores[player.id]
    if (!count(points, 1_000_000)) throw new Error('Invalid public score.')
    scores[player.id] = points
  }
  const phase = value.phase as PublicGame['phase']
  return {
    gameId: value.gameId, version: value.version, round: value.round, dealer: value.dealer,
    matchFormat: value.matchFormat as MatchFormat, finishedOrder: value.finishedOrder,
    players, eligiblePlayerIds, dqPlayerIds, scores, activeColor: value.activeColor,
    direction: value.direction, current: value.current, phase,
    lastCardPlayerId: value.lastCardPlayerId, roundWinnerId: value.roundWinnerId,
    roundPoints: value.roundPoints, winnerId: value.winnerId, walkover: value.walkover,
    turnDurationMs: value.turnDurationMs, turnDeadline: value.turnDeadline,
    disconnectDeadline: value.disconnectDeadline, counts, topCard: parseCard(value.topCard),
    drawCount: value.drawCount, challengePlayerId: value.challengePlayerId,
    challengeDeadline: value.challengeDeadline, drawnCardPlayable: value.drawnCardPlayable,
  }
}

export type LobbySnapshot = { revision: number; gameId: string | null; members: Member[] }

export function parseLobbySnapshot(value: unknown, roomId: string): LobbySnapshot {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'revision', 'gameId', 'members']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'room:lobby_state' ||
      !count(value.revision, Number.MAX_SAFE_INTEGER) || (value.gameId !== null && !id(value.gameId)) ||
      !Array.isArray(value.members) || value.members.some((member: unknown) =>
        !record(member) || !(exact(member, ['id', 'name', 'color', 'role', 'requestedRole', 'connected']) ||
          exact(member, ['id', 'name', 'color', 'role', 'requestedRole', 'connected', 'displayOnly']) ||
          exact(member, ['id', 'name', 'color', 'avatarId', 'role', 'requestedRole', 'connected']) ||
          exact(member, ['id', 'name', 'color', 'avatarId', 'role', 'requestedRole', 'connected', 'displayOnly'])))) {
    throw new Error('Invalid lobby update.')
  }

  return { revision: value.revision, gameId: value.gameId, members: parseMembers(value.members) }
}

export type StandingsSnapshot = { revision: number; standings: RoomStanding[] }

export function parseStandingsSnapshot(value: unknown, roomId: string): StandingsSnapshot {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'revision', 'standings']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'room:standings' ||
      !count(value.revision, Number.MAX_SAFE_INTEGER) || !Array.isArray(value.standings)) {
    throw new Error('Invalid room standings.')
  }
  const seen = new Set<string>()
  const standings = value.standings.map((entry: unknown): RoomStanding => {
    if (!record(entry) || !(exact(entry, ['id', 'name', 'color', 'wins']) ||
        exact(entry, ['id', 'name', 'color', 'avatarId', 'wins'])) || !id(entry.id) ||
        seen.has(entry.id) || typeof entry.name !== 'string' || entry.name.trim() !== entry.name ||
        [...entry.name].length < 1 || [...entry.name].length > 24 ||
        typeof entry.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(entry.color) ||
        ('avatarId' in entry && !isAvatarId(entry.avatarId)) ||
        !count(entry.wins, Number.MAX_SAFE_INTEGER)) {
      throw new Error('Invalid room standings.')
    }
    seen.add(entry.id)
    return {
      id: entry.id, name: entry.name, color: entry.color,
      avatarId: 'avatarId' in entry && isAvatarId(entry.avatarId) ? entry.avatarId : DEFAULT_AVATAR_ID,
      wins: entry.wins,
    }
  })
  return { revision: value.revision, standings }
}

export function parseGameSnapshot(value: unknown, roomId: string): PublicGame {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'state']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'game:public_state') {
    throw new Error('Invalid game update.')
  }
  return parsePublicGame(value.state)
}

export function parseAnyGameSnapshot(value: unknown, roomId: string): PublicGame | GenericPublicState {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'state']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'game:public_state') {
    throw new Error('Invalid game update.')
  }
  if (isGenericPublicState(value.state)) return value.state
  return parsePublicGame(value.state)
}

export function parseAnyPrivateState(value: unknown, roomId: string, playerId: string): PrivateHand | GenericPrivateState {
  validatePayloadSize(value)
  if (record(value) && value.v === 1 && value.roomId === roomId && value.event === 'game:private_hand' &&
      value.playerId === playerId && isGenericPrivateState(value.data) &&
      value.gameId === value.data.gameId) {
    return value.data
  }
  return parsePrivateHand(value, roomId, playerId)
}

export function parsePrivateHand(value: unknown, roomId: string, playerId: string): PrivateHand {
  validatePayloadSize(value)
  if (!record(value) || !exact(value, ['v', 'roomId', 'event', 'gameId', 'playerId', 'version',
      'cards', 'drawnCardId', 'challengeReveal']) ||
      value.v !== 1 || value.roomId !== roomId || value.event !== 'game:private_hand' ||
      value.playerId !== playerId || !id(value.gameId) || !count(value.version, Number.MAX_SAFE_INTEGER)) {
    throw new Error('Invalid private hand.')
  }
  const hand = decodeHand(value.cards)
  if (value.drawnCardId !== null && (typeof value.drawnCardId !== 'string' || !id(value.drawnCardId) ||
      !hand.cards.some((card) => card.id === value.drawnCardId))) throw new Error('Invalid drawn card.')
  let challengeReveal: ChallengeReveal | null = null
  if (value.challengeReveal !== null) {
    const reveal = value.challengeReveal
    if (!record(reveal) || !exact(reveal, ['challengedPlayerId', 'cards', 'legal', 'outcome']) ||
        typeof reveal.challengedPlayerId !== 'string' || !id(reveal.challengedPlayerId) ||
        typeof reveal.legal !== 'boolean' || (reveal.outcome !== 'guilty' && reveal.outcome !== 'not-guilty')) {
      throw new Error('Invalid private challenge reveal.')
    }
    const decoded = decodeHand(Array.isArray(reveal.cards) ? reveal.cards.map((card) =>
      card && typeof card === 'object' && !Array.isArray(card) ? encodeRevealCard(card) : card) : reveal.cards)
    challengeReveal = {
      challengedPlayerId: reveal.challengedPlayerId, legal: reveal.legal, outcome: reveal.outcome,
      cards: decoded.cards,
    }
  }
  return {
    gameId: value.gameId, version: value.version, ...hand,
    drawnCardId: value.drawnCardId as string | null, challengeReveal,
  }
}

function encodeRevealCard(value: Record<string, unknown>): unknown {
  if (typeof value.id !== 'string') return value
  if (value.kind === 'wild' || value.kind === 'wild4') return [value.id, value.kind === 'wild' ? 'w' : 'f', false]
  const color = { red: 'r', blue: 'b', green: 'g', yellow: 'y' }[String(value.color) as Color]
  const face = value.kind === 'number' ? String(value.value)
    : value.kind === 'skip' ? 's'
      : value.kind === 'reverse' ? 'r'
        : value.kind === 'draw2' ? 'd' : ''
  return [value.id, `${color ?? ''}${face}`, false]
}
