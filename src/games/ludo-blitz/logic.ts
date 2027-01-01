import { expireTurn, isRecord, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type LudoMode = 'blitz' | 'classic'
export type LudoFinish = 'first-to-finish' | 'full-podium'

// Track model per player:
// progress = -1 => in yard
// progress = 0..50 => shared 52-square outer ring starting at playerIndex * 13
// progress = 51..55 => private home column (safe)
// progress = 56 => HOME (finished!)
export const RING_LENGTH = 52
export const HOME_PROGRESS = 56
export const SAFE_RING_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47])
export const SEAT_SHAPES = ['●', '◆', '■', '▲'] as const
export const SEAT_COLORS = ['#d4474d', '#1f5796', '#1e6d61', '#d9a441'] as const

export type LudoState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  mode: LudoMode
  finish: LudoFinish
  tokensPerPlayer: 2 | 4
  turnDurationMs: number | null
  turnDeadline: number | null
  tokens: Record<string, number[]>
  current: number
  awaitingMove: boolean
  lastRoll: number | null
  consecutiveSixes: number
  finishedOrder: string[]
  dqPlayerIds: string[]
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function rollDie(): number {
  const arr = new Uint32Array(1)
  crypto.getRandomValues(arr)
  return (arr[0]! % 6) + 1
}

export function ringIndexFor(playerIndex: number, progress: number): number | null {
  if (progress < 0 || progress > 50) return null
  return (playerIndex * 13 + progress) % RING_LENGTH
}

export function legalTokenIndices(tokens: number[], roll: number): number[] {
  const legal: number[] = []
  tokens.forEach((progress, idx) => {
    if (progress === HOME_PROGRESS) return
    if (progress === -1) {
      if (roll === 6) legal.push(idx)
      return
    }
    if (progress + roll <= HOME_PROGRESS) legal.push(idx)
  })
  return legal
}

function nextActiveIndex(state: LudoState, fromIndex: number): number {
  const n = state.players.length
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n
    const id = state.players[idx]!.id
    if (!state.finishedOrder.includes(id) && !state.dqPlayerIds.includes(id)) {
      return idx
    }
  }
  return fromIndex
}

function activeRemainingIds(state: LudoState): string[] {
  return state.players
    .map((p) => p.id)
    .filter((id) => !state.finishedOrder.includes(id) && !state.dqPlayerIds.includes(id))
}

export const ludoBlitzModule: GameModule<LudoState> = {
  id: 'ludo-blitz',
  name: 'Ludo Blitz',
  minPlayers: 2,
  maxPlayers: 4,
  hasPrivateState: false,

  createState(gameId: string, players: GamePlayer[], settings: GameSettings, now: number): LudoState {
    if (players.length < 2 || players.length > 4) {
      throw new Error('Ludo Blitz requires 2 to 4 players.')
    }
    const mode: LudoMode = settings.ludoMode === 'classic' ? 'classic' : 'blitz'
    const finish: LudoFinish = settings.ludoFinish === 'full-podium' ? 'full-podium' : 'first-to-finish'
    const tokensPerPlayer: 2 | 4 = mode === 'classic' ? 4 : 2
    const turnDurationMs = parseTurnMs(settings)
    const tokens = Object.fromEntries(players.map((p) => [p.id, Array<number>(tokensPerPlayer).fill(-1)]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      mode,
      finish,
      tokensPerPlayer,
      turnDurationMs,
      turnDeadline: turnDurationMs ? now + turnDurationMs : null,
      tokens,
      current: 0,
      awaitingMove: false,
      lastRoll: null,
      consecutiveSixes: 0,
      finishedOrder: [],
      dqPlayerIds: [],
      winnerId: null,
      walkover: false,
      notice: `${mode === 'blitz' ? 'Blitz (2 tokens)' : 'Classic (4 tokens)'} started! Roll a 6 to exit the yard.`,
    }
  },

  dispatch(state: LudoState, actorId: string, rawAction: unknown, now: number): DispatchOutcome<LudoState> {
    if (state.phase !== 'playing') {
      return { state, status: 'rejected', reason: 'The game has already finished.' }
    }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }

    if (rawAction.type === 'leave-match') {
      if (!state.players.some((p) => p.id === actorId)) {
        return { state, status: 'rejected', reason: 'You are not in this match.' }
      }
      if (state.finishedOrder.includes(actorId)) {
        return { state, status: 'rejected', reason: 'You have already finished this match.' }
      }
      if (state.dqPlayerIds.includes(actorId)) {
        return { state, status: 'rejected', reason: 'You have already left this match.' }
      }
      const dqPlayerIds = [...state.dqPlayerIds, actorId]
      const draft: LudoState = { ...state, version: state.version + 1, dqPlayerIds }
      const remaining = activeRemainingIds(draft)
      if (remaining.length <= 1) {
        const winnerId = draft.finishedOrder[0] ?? remaining[0] ?? null
        return {
          state: {
            ...draft,
            phase: 'finished',
            winnerId,
            walkover: draft.finishedOrder.length === 0,
            turnDeadline: null,
            notice: 'A player left the match — game finished.',
          },
          status: 'accepted',
          reason: null,
        }
      }
      if (state.players[state.current]?.id === actorId) {
        draft.current = nextActiveIndex(draft, state.current)
        draft.awaitingMove = false
        draft.consecutiveSixes = 0
      }
      draft.turnDeadline = draft.turnDurationMs ? now + draft.turnDurationMs : null
      return { state: draft, status: 'accepted', reason: null }
    }

    const active = state.players[state.current]
    if (!active || active.id !== actorId) {
      return { state, status: 'rejected', reason: 'It is not your turn.' }
    }

    if (rawAction.type === 'roll') {
      if (state.awaitingMove) {
        return { state, status: 'rejected', reason: 'Choose a token to move first.' }
      }
      const isTest = typeof process !== 'undefined' && process.env?.VITEST === 'true'
      const overrideRoll = isTest && typeof rawAction._testRoll === 'number' && rawAction._testRoll >= 1 && rawAction._testRoll <= 6
        ? rawAction._testRoll
        : null
      const roll = overrideRoll ?? rollDie()
      const consecutiveSixes = roll === 6 ? state.consecutiveSixes + 1 : 0

      if (consecutiveSixes >= 3) {
        return {
          state: {
            ...state,
            version: state.version + 1,
            lastRoll: roll,
            consecutiveSixes: 0,
            awaitingMove: false,
            current: nextActiveIndex(state, state.current),
            turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
            notice: `${active.name} rolled three 6s in a row — turn forfeited!`,
          },
          status: 'accepted',
          reason: null,
        }
      }

      const legal = legalTokenIndices(state.tokens[active.id] ?? [], roll)
      if (legal.length === 0) {
        return {
          state: {
            ...state,
            version: state.version + 1,
            lastRoll: roll,
            consecutiveSixes: roll === 6 ? consecutiveSixes : 0,
            awaitingMove: false,
            current: roll === 6 ? state.current : nextActiveIndex(state, state.current),
            turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
            notice: `${active.name} rolled ${roll} — no legal moves.`,
          },
          status: 'accepted',
          reason: null,
        }
      }

      return {
        state: {
          ...state,
          version: state.version + 1,
          lastRoll: roll,
          consecutiveSixes,
          awaitingMove: true,
          turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
          notice: `${active.name} rolled ${roll} — pick a token to move.`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (rawAction.type === 'move') {
      if (!state.awaitingMove || state.lastRoll === null) {
        return { state, status: 'rejected', reason: 'Roll the die first.' }
      }
      const tokenIndex = rawAction.tokenIndex
      const myTokens = [...(state.tokens[active.id] ?? [])]
      const legal = legalTokenIndices(myTokens, state.lastRoll)
      if (typeof tokenIndex !== 'number' || !legal.includes(tokenIndex)) {
        return { state, status: 'rejected', reason: 'That token cannot make that move.' }
      }

      const roll = state.lastRoll
      const prev = myTokens[tokenIndex]!
      const nextPos = prev === -1 ? 0 : prev + roll
      myTokens[tokenIndex] = nextPos
      const tokens: Record<string, number[]> = { ...state.tokens, [active.id]: myTokens }

      let captured = false
      let reachedHome = nextPos === HOME_PROGRESS
      let note = prev === -1
        ? `${active.name} brought token ${tokenIndex + 1} onto the board!`
        : `${active.name} moved token ${tokenIndex + 1} to step ${nextPos}.`

      const targetRing = ringIndexFor(state.current, nextPos)
      if (targetRing !== null && !SAFE_RING_INDICES.has(targetRing)) {
        for (let otherIdx = 0; otherIdx < state.players.length; otherIdx++) {
          if (otherIdx === state.current) continue
          const other = state.players[otherIdx]!
          if (state.dqPlayerIds.includes(other.id) || state.finishedOrder.includes(other.id)) continue
          const otherTokens = [...(tokens[other.id] ?? [])]
          let hit = false
          for (let t = 0; t < otherTokens.length; t++) {
            if (ringIndexFor(otherIdx, otherTokens[t]!) === targetRing) {
              otherTokens[t] = -1
              hit = true
              captured = true
            }
          }
          if (hit) {
            tokens[other.id] = otherTokens
            note += ` Captured ${other.name}'s token!`
          }
        }
      }

      if (reachedHome) {
        note += ` Token ${tokenIndex + 1} reached Home!`
      }

      const allHome = myTokens.every((p) => p === HOME_PROGRESS)
      const finishedOrder = allHome && !state.finishedOrder.includes(active.id)
        ? [...state.finishedOrder, active.id]
        : state.finishedOrder

      const draft: LudoState = {
        ...state,
        version: state.version + 1,
        tokens,
        finishedOrder,
        awaitingMove: false,
        notice: note,
      }

      if (allHome) {
        if (state.finish === 'first-to-finish') {
          draft.phase = 'finished'
          draft.winnerId = active.id
          draft.turnDeadline = null
          draft.notice = `${active.name} brought all tokens home and wins!`
          return { state: draft, status: 'accepted', reason: null }
        }
        const remaining = activeRemainingIds(draft)
        if (remaining.length <= 1) {
          draft.phase = 'finished'
          draft.winnerId = finishedOrder[0] ?? active.id
          draft.turnDeadline = null
          draft.notice = `${active.name} finished! Full podium complete.`
          return { state: draft, status: 'accepted', reason: null }
        }
      }

      const extraTurn = !allHome && (roll === 6 || captured || reachedHome)
      if (extraTurn) {
        draft.current = state.current
        draft.consecutiveSixes = roll === 6 ? state.consecutiveSixes : 0
        draft.notice = `${note} Bonus turn!`
      } else {
        draft.current = nextActiveIndex(draft, state.current)
        draft.consecutiveSixes = 0
      }
      draft.turnDeadline = draft.turnDurationMs ? now + draft.turnDurationMs : null
      return { state: draft, status: 'accepted', reason: null }
    }

    return { state, status: 'rejected', reason: 'Invalid action.' }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const active = state.players[state.current]
    return {
      state: {
        ...state,
        version: state.version + 1,
        awaitingMove: false,
        consecutiveSixes: 0,
        current: nextActiveIndex(state, state.current),
        turnDeadline: state.turnDurationMs ? now + state.turnDurationMs : null,
        notice: `${active?.name ?? 'Player'} ran out of time — turn skipped.`,
      },
      changed: true,
    }
  },

  skipAway: (state, playerId, now) => expireTurn(ludoBlitzModule.advanceClock, state, playerId, now),

  setConnection(state, playerId, connected) {
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    const tokens = { ...state.tokens }
    if (previousId in tokens) {
      tokens[nextId] = tokens[previousId]!
      delete tokens[previousId]
    }
    return {
      ...state,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      tokens,
      finishedOrder: state.finishedOrder.map((id) => (id === previousId ? nextId : id)),
      dqPlayerIds: state.dqPlayerIds.map((id) => (id === previousId ? nextId : id)),
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => s.turnDeadline,

  getPlacements(state: LudoState): GamePlacement[] {
    const n = state.players.length
    const active = state.players
      .map((p) => p.id)
      .filter((id) => !state.finishedOrder.includes(id) && !state.dqPlayerIds.includes(id))
      .sort((a, b) => {
        const sum = (id: string) => (state.tokens[id] ?? []).reduce((acc, v) => acc + Math.max(0, v), 0)
        return sum(b) - sum(a)
      })
    const ordered = [...state.finishedOrder, ...active, ...state.dqPlayerIds]
    return ordered.map((playerId, idx) => {
      const rank = idx + 1
      const dq = state.dqPlayerIds.includes(playerId)
      const points = state.finish === 'full-podium' ? (dq ? 0 : Math.max(0, n - rank)) : (state.winnerId === playerId ? 1 : 0)
      return { playerId, placement: rank, disqualified: dq, points }
    })
  },

  publicSnapshot(state: LudoState): GenericPublicState {
    return {
      gameKey: 'ludo-blitz',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players,
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        mode: state.mode,
        finish: state.finish,
        tokensPerPlayer: state.tokensPerPlayer,
        tokens: state.tokens,
        current: state.current,
        awaitingMove: state.awaitingMove,
        lastRoll: state.lastRoll,
        consecutiveSixes: state.consecutiveSixes,
        finishedOrder: state.finishedOrder,
        dqPlayerIds: state.dqPlayerIds,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: () => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
