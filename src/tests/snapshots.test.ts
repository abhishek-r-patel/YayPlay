import { describe, expect, it } from 'vitest'
import { publicGame, startGame } from '../games/yuno/logic'
import type { Player } from '../games/yuno/types'
import { encodeHand } from '../games/yuno/wire'
import { parseGameSnapshot, parseLobbySnapshot, parsePrivateHand, parseStandingsSnapshot } from '../platform/lib/snapshots'
import { validatePayloadSize } from '../platform/lib/realtime'

const players: Player[] = [
  { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', connected: true },
  { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', avatarId: '02-dog', connected: true },
]
const roomId = crypto.randomUUID()

describe('room snapshot validation', () => {
  it('accepts valid public state but rejects leaked hidden data and inconsistent phases', () => {
    const state = publicGame(startGame(players))
    const message = { v: 1, roomId, event: 'game:public_state', state }
    expect(parseGameSnapshot(message, roomId)).toEqual(state)
    expect(() => parseGameSnapshot({ ...message, state: { ...state, hands: {} } }, roomId)).toThrow('Invalid')
    expect(() => parseGameSnapshot({ ...message, state: { ...state, challengePlayerId: players[0]!.id } }, roomId)).toThrow('Invalid')
    expect(() => parseGameSnapshot(message, crypto.randomUUID())).toThrow('Invalid')
  })

  it('defaults avatar-less legacy snapshots to the star avatar', () => {
    const state = publicGame(startGame(players))
    const legacyState = {
      ...state,
      players: state.players.map(({ avatarId: _avatarId, ...player }) => player),
    }
    const parsed = parseGameSnapshot({
      v: 1, roomId, event: 'game:public_state', state: legacyState,
    }, roomId)
    expect(parsed.players.every((player) => player.avatarId === '08-star')).toBe(true)

    const member = {
      id: crypto.randomUUID(), name: 'Legacy', color: '#b71c1c',
      role: 'player', requestedRole: 'player', connected: true,
    }
    expect(parseLobbySnapshot({
      v: 1, roomId, event: 'room:lobby_state', revision: 1, gameId: null, members: [member],
    }, roomId).members[0]?.avatarId).toBe('08-star')
    expect(parseStandingsSnapshot({
      v: 1, roomId, event: 'room:standings', revision: 1,
      standings: [{ id: crypto.randomUUID(), name: 'Legacy', color: '#b71c1c', wins: 1 }],
    }, roomId).standings[0]?.avatarId).toBe('08-star')
  })

  it('validates private hand owner, game and compact cards', () => {
    const state = startGame(players)
    const message = {
      v: 1, roomId, event: 'game:private_hand', gameId: state.gameId, playerId: players[0]!.id,
      version: state.version, cards: encodeHand(state.hands[players[0]!.id]!, []),
      drawnCardId: null, challengeReveal: null,
    }
    expect(parsePrivateHand(message, roomId, players[0]!.id).cards).toEqual(state.hands[players[0]!.id])
    expect(() => parsePrivateHand(message, roomId, players[1]!.id)).toThrow('Invalid')
    expect(() => parsePrivateHand({ ...message, cards: [['bad', 'r1', true]] }, roomId, players[0]!.id)).toThrow('Invalid')
  })

  it('accepts a compact challenge reveal only in the private hand envelope', () => {
    const state = startGame(players)
    const revealCards = state.hands[players[1]!.id]!
    const message = {
      v: 1, roomId, event: 'game:private_hand', gameId: state.gameId, playerId: players[0]!.id,
      version: state.version, cards: encodeHand(state.hands[players[0]!.id]!, []),
      drawnCardId: null,
      challengeReveal: {
        challengedPlayerId: players[1]!.id,
        cards: encodeHand(revealCards, []),
        legal: false,
        outcome: 'guilty',
      },
    }
    expect(parsePrivateHand(message, roomId, players[0]!.id).challengeReveal?.cards).toEqual(revealCards)
    expect(() => parsePrivateHand({ ...message, challengeReveal: { ...message.challengeReveal, outcome: 'other' } },
      roomId, players[0]!.id)).toThrow('Invalid')
  })

  it('keeps a full lobby of long Unicode names under the message budget', () => {
    const members = Array.from({ length: 30 }, () => ({
      id: crypto.randomUUID(), name: '😀'.repeat(24), color: '#123456', avatarId: '08-star',
      role: 'spectator', requestedRole: 'spectator', connected: true,
    }))
    const lobby = { v: 1, roomId, event: 'room:lobby_state', revision: 1, gameId: null, members }
    expect(() => validatePayloadSize(lobby)).not.toThrow()
    expect(parseLobbySnapshot(lobby, roomId).members).toHaveLength(30)
    expect(() => parseLobbySnapshot({ ...lobby, members: [...members, members[0]] }, roomId)).toThrow()
  })

  it('keeps display-only membership and room standings on separate, validated shapes', () => {
    const display = {
      id: crypto.randomUUID(), name: 'Shared display', color: '#00A492', avatarId: '08-star',
      role: 'spectator', requestedRole: 'spectator', connected: true, displayOnly: true,
    }
    expect(parseLobbySnapshot({
      v: 1, roomId, event: 'room:lobby_state', revision: 2, gameId: null, members: [display],
    }, roomId).members[0]?.displayOnly).toBe(true)
    const standings = { v: 1, roomId, event: 'room:standings', revision: 2, standings: [
      { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', wins: 2 },
    ] }
    expect(parseStandingsSnapshot(standings, roomId).standings[0]?.wins).toBe(2)
    expect(() => parseStandingsSnapshot({ ...standings, standings: [{ ...standings.standings[0], wins: -1 }] }, roomId)).toThrow()
  })
})
