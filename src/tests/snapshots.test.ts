import { describe, expect, it } from 'vitest'
import { publicGame, startGame } from '../games/color-clash/logic'
import type { Player } from '../games/color-clash/types'
import { encodeHand } from '../games/color-clash/wire'
import { parseGameSnapshot, parseLobbySnapshot, parsePrivateHand } from '../platform/lib/snapshots'
import { validatePayloadSize } from '../platform/lib/realtime'

const players: Player[] = [
  { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', connected: true },
  { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', connected: true },
]
const roomId = crypto.randomUUID()

describe('room snapshot validation', () => {
  it('accepts valid public state but rejects leaked hidden data and inconsistent phases', () => {
    const state = publicGame(startGame(players))
    const message = { v: 1, roomId, event: 'game:public_state', state }
    expect(parseGameSnapshot(message, roomId)).toEqual(state)
    expect(() => parseGameSnapshot({ ...message, state: { ...state, hands: {} } }, roomId)).toThrow('Invalid')
    expect(() => parseGameSnapshot({ ...message, state: { ...state, callPlayerId: players[0]!.id } }, roomId)).toThrow('Invalid')
    expect(() => parseGameSnapshot(message, crypto.randomUUID())).toThrow('Invalid')
  })

  it('validates private hand owner, game and compact cards', () => {
    const state = startGame(players)
    const message = {
      v: 1, roomId, event: 'game:private_hand', gameId: state.gameId, playerId: players[0]!.id,
      version: state.version, cards: encodeHand(state.hands[players[0]!.id]!, []),
    }
    expect(parsePrivateHand(message, roomId, players[0]!.id).cards).toEqual(state.hands[players[0]!.id])
    expect(() => parsePrivateHand(message, roomId, players[1]!.id)).toThrow('Invalid')
    expect(() => parsePrivateHand({ ...message, cards: [['bad', 'r1', true]] }, roomId, players[0]!.id)).toThrow('Invalid')
  })

  it('keeps a full lobby of long Unicode names under the message budget', () => {
    const members = Array.from({ length: 30 }, () => ({
      id: crypto.randomUUID(), name: '😀'.repeat(24), color: '#123456',
      role: 'spectator', requestedRole: 'spectator', connected: true,
    }))
    const lobby = { v: 1, roomId, event: 'room:lobby_state', revision: 1, gameId: null, members }
    expect(() => validatePayloadSize(lobby)).not.toThrow()
    expect(parseLobbySnapshot(lobby, roomId).members).toHaveLength(30)
    expect(() => parseLobbySnapshot({ ...lobby, members: [...members, members[0]] }, roomId)).toThrow()
  })
})
