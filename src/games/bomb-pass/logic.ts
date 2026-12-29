import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type BombState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  aliveIds: string[]
  eliminatedOrder: string[]
  holderId: string
  tapsDone: number
  tapsNeeded: number
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function randomFuseMs(): number {
  const arr = new Uint32Array(1)
  crypto.getRandomValues(arr)
  return 10000 + (arr[0]! % 12000) // 10–22s hidden fuse
}

export const bombPassModule: GameModule<BombState> = {
  id: 'bomb-pass',
  name: 'Bomb Pass',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, _settings: GameSettings, now): BombState {
    if (players.length < 2 || players.length > 8) throw new Error('Bomb Pass requires 2 to 8 players.')
    const aliveIds = players.map((p) => p.id)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      aliveIds,
      eliminatedOrder: [],
      holderId: aliveIds[0]!,
      tapsDone: 0,
      tapsNeeded: 3,
      turnDeadline: now + randomFuseMs(),
      winnerId: null,
      walkover: false,
      notice: `${players[0]!.name} has the bomb! Tap 3 times to unlock Pass.`,
    }
  },

  dispatch(state, actorId, rawAction): DispatchOutcome<BombState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (actorId !== state.holderId) return { state, status: 'rejected', reason: 'You do not hold the bomb.' }

    if (rawAction.type === 'defuse-tap') {
      if (state.tapsDone >= state.tapsNeeded) {
        return { state, status: 'rejected', reason: 'Already unlocked — pick a player to pass to!' }
      }
      const nextTaps = state.tapsDone + 1
      return {
        state: {
          ...state,
          version: state.version + 1,
          tapsDone: nextTaps,
          notice: nextTaps >= state.tapsNeeded ? 'Unlocked! Pick someone to pass the bomb to!' : `Defuse tap ${nextTaps}/${state.tapsNeeded}!`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'pass') {
      if (state.tapsDone < state.tapsNeeded) return { state, status: 'rejected', reason: 'Complete the 3-tap combo first!' }
      const targetId = rawAction.targetId
      if (typeof targetId !== 'string' || targetId === actorId || !state.aliveIds.includes(targetId)) {
        return { state, status: 'rejected', reason: 'Choose another alive player.' }
      }
      const target = state.players.find((p) => p.id === targetId)
      return {
        state: {
          ...state,
          version: state.version + 1,
          holderId: targetId,
          tapsDone: 0,
          notice: `Passed to ${target?.name ?? 'player'}!`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    return { state, status: 'rejected', reason: 'Invalid action.' }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const exploded = state.holderId
    const explodedName = state.players.find((p) => p.id === exploded)?.name ?? 'Player'
    const aliveIds = state.aliveIds.filter((id) => id !== exploded)
    const eliminatedOrder = [...state.eliminatedOrder, exploded]
    if (aliveIds.length <= 1) {
      const winnerId = aliveIds[0] ?? null
      const winnerName = state.players.find((p) => p.id === winnerId)?.name ?? 'Player'
      return {
        state: {
          ...state,
          version: state.version + 1,
          phase: 'finished',
          aliveIds,
          eliminatedOrder,
          winnerId,
          turnDeadline: null,
          notice: `BOOM! ${explodedName} busted! ${winnerName} wins!`,
        },
        changed: true,
      }
    }
    const nextHolder = aliveIds[0]!
    const nextName = state.players.find((p) => p.id === nextHolder)?.name ?? 'Player'
    return {
      state: {
        ...state,
        version: state.version + 1,
        aliveIds,
        eliminatedOrder,
        holderId: nextHolder,
        tapsDone: 0,
        turnDeadline: now + randomFuseMs(),
        notice: `BOOM! ${explodedName} eliminated! New bomb on ${nextName}.`,
      },
      changed: true,
    }
  },

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      aliveIds: state.aliveIds.map((id) => (id === previousId ? nextId : id)),
      eliminatedOrder: state.eliminatedOrder.map((id) => (id === previousId ? nextId : id)),
      holderId: state.holderId === previousId ? nextId : state.holderId,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: () => null, // Fuse is intentionally hidden!

  getPlacements(state): GamePlacement[] {
    const ordered = [...state.aliveIds, ...[...state.eliminatedOrder].reverse()]
    return ordered.map((playerId, idx) => ({
      playerId,
      placement: idx + 1,
      disqualified: false,
      points: state.winnerId === playerId ? 1 : 0,
    }))
  },

  publicSnapshot(state): GenericPublicState {
    return {
      gameKey: 'bomb-pass',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: null,
      data: {
        aliveIds: state.aliveIds,
        eliminatedOrder: state.eliminatedOrder,
        holderId: state.holderId,
        tapsDone: state.tapsDone,
        tapsNeeded: state.tapsNeeded,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
