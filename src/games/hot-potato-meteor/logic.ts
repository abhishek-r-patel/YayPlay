import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type MeteorPrompt = { prompt: string; options: [string, string, string]; correctIndex: 0 | 1 | 2 }

function makePrompt(): MeteorPrompt {
  const r = new Uint32Array(5)
  crypto.getRandomValues(r)
  const a = 2 + (r[0]! % 9)
  const b = 2 + (r[1]! % 9)
  const sum = a + b
  const mode = r[2]! % 3
  const d1 = 1 + (r[3]! % 3)
  const d2 = d1 + 1 + (r[4]! % 2)
  const wrong1 = mode === 0 ? sum + d1 : mode === 1 ? Math.max(1, sum - d1) : sum + d1
  const wrong2 = mode === 0 ? sum + d2 : mode === 1 ? Math.max(1, sum - d2) : Math.max(1, sum - d1)
  const set = [...new Set([sum, wrong1, wrong2])]
  let fill = sum + 4
  while (set.length < 3) {
    if (!set.includes(fill)) set.push(fill)
    fill++
  }
  const options: [string, string, string] = [String(set[0]!), String(set[1]!), String(set[2]!)]
  const correctIndex = (r[4]! % 3) as 0 | 1 | 2
  const tmp = options[correctIndex]!
  options[correctIndex] = options[0]!
  options[0] = tmp
  return { prompt: `${a} + ${b} = ?`, options, correctIndex }
}

function randomFuseMs(heat: number): number {
  const arr = new Uint32Array(1)
  crypto.getRandomValues(arr)
  const base = Math.max(6000, 14000 - heat * 1200)
  return base + (arr[0]! % 7000)
}

export type MeteorState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  aliveIds: string[]
  eliminatedOrder: string[]
  holderId: string
  heat: number
  prompt: MeteorPrompt
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function neighbor(aliveIds: string[], holderId: string, dir: 'left' | 'right'): string {
  const idx = aliveIds.indexOf(holderId)
  const n = aliveIds.length
  if (idx === -1 || n <= 1) return holderId
  const nextIdx = dir === 'right' ? (idx + 1) % n : (idx - 1 + n) % n
  return aliveIds[nextIdx]!
}

export const meteorModule: GameModule<MeteorState> = {
  id: 'hot-potato-meteor',
  name: 'Hot Potato Meteor',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: false,

  createState(gameId, players, _settings: GameSettings, now): MeteorState {
    if (players.length < 2 || players.length > 8) throw new Error('Hot Potato Meteor requires 2 to 8 players.')
    const aliveIds = players.map((p) => p.id)
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      aliveIds,
      eliminatedOrder: [],
      holderId: aliveIds[0]!,
      heat: 1,
      prompt: makePrompt(),
      turnDeadline: now + randomFuseMs(1),
      winnerId: null,
      walkover: false,
      notice: `Solve the quick prompt to fling the meteor left or right!`,
    }
  },

  dispatch(state, actorId, rawAction): DispatchOutcome<MeteorState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction) || rawAction.type !== 'fling') return { state, status: 'rejected', reason: 'Invalid action.' }
    if (actorId !== state.holderId) return { state, status: 'rejected', reason: 'You do not hold the meteor.' }
    const choice = rawAction.choice
    if (rawAction.dir !== 'left' && rawAction.dir !== 'right') {
      return { state, status: 'rejected', reason: 'Choose left or right.' }
    }
    const dir = rawAction.dir
    if (choice !== 0 && choice !== 1 && choice !== 2) return { state, status: 'rejected', reason: 'Choose an answer.' }
    if (choice !== state.prompt.correctIndex) {
      return {
        state: { ...state, version: state.version + 1, notice: 'Wrong answer! Try again before it hits!' },
        status: 'rejected',
        reason: 'Wrong answer! Try again.',
      }
    }
    const nextHolder = neighbor(state.aliveIds, actorId, dir)
    const nextName = state.players.find((p) => p.id === nextHolder)?.name ?? 'player'
    return {
      state: {
        ...state,
        version: state.version + 1,
        holderId: nextHolder,
        prompt: makePrompt(),
        notice: `Flung ${dir} to ${nextName}!`,
      },
      status: 'accepted',
      reason: null,
    }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const hit = state.holderId
    const hitName = state.players.find((p) => p.id === hit)?.name ?? 'Player'
    const aliveIds = state.aliveIds.filter((id) => id !== hit)
    const eliminatedOrder = [...state.eliminatedOrder, hit]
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
          notice: `IMPACT! ${hitName} out! ${winnerName} wins!`,
        },
        changed: true,
      }
    }
    const nextHeat = state.heat + 1
    return {
      state: {
        ...state,
        version: state.version + 1,
        aliveIds,
        eliminatedOrder,
        holderId: aliveIds[0]!,
        heat: nextHeat,
        prompt: makePrompt(),
        turnDeadline: now + randomFuseMs(nextHeat),
        notice: `IMPACT! ${hitName} eliminated! Heat level ${nextHeat}!`,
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
  getTurnDeadline: () => null,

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
      gameKey: 'hot-potato-meteor',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: null,
      data: {
        aliveIds: state.aliveIds,
        holderId: state.holderId,
        heat: state.heat,
        prompt: { prompt: state.prompt.prompt, options: state.prompt.options },
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
