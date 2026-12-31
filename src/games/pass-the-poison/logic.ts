import { isRecord } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type PoisonStage = 'choose-pass' | 'choose-accept'

export type PoisonState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  lives: Record<string, number>
  eliminated: string[]
  round: number
  holderIndex: number
  targetIndex: number | null
  /** Secret cup index (0 = poisoned, 1 = safe) for current turn's choice */
  poisonedChoice: 'pass' | 'keep'
  stage: PoisonStage
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function aliveIndices(state: Pick<PoisonState, 'players' | 'eliminated'>): number[] {
  const out: number[] = []
  state.players.forEach((p, idx) => {
    if (!state.eliminated.includes(p.id)) out.push(idx)
  })
  return out
}

function nextAliveIndex(state: Pick<PoisonState, 'players' | 'eliminated'>, fromIndex: number): number {
  const total = state.players.length
  for (let step = 1; step <= total; step++) {
    const idx = (fromIndex + step) % total
    if (!state.eliminated.includes(state.players[idx]!.id)) return idx
  }
  return fromIndex
}

function applyDrink(state: PoisonState, drinkerId: string, reasonText: string): PoisonState {
  const lives = { ...state.lives, [drinkerId]: Math.max(0, (state.lives[drinkerId] ?? 0) - 1) }
  const drinkerName = state.players.find((p) => p.id === drinkerId)?.name ?? 'Player'
  const eliminated = lives[drinkerId] === 0 && !state.eliminated.includes(drinkerId)
    ? [...state.eliminated, drinkerId]
    : state.eliminated
  const survivors = state.players.filter((p) => !eliminated.includes(p.id))

  if (survivors.length <= 1) {
    const winner = survivors[0] ?? null
    return {
      ...state,
      version: state.version + 1,
      phase: 'finished',
      lives,
      eliminated,
      targetIndex: null,
      winnerId: winner ? winner.id : null,
      turnDeadline: null,
      notice: winner
        ? `${reasonText} ${drinkerName} is out! ${winner.name} survives and wins!`
        : `${reasonText} Match over!`,
    }
  }

  const nextHolder = nextAliveIndex({ players: state.players, eliminated }, state.holderIndex)
  const lostLabel = lives[drinkerId] === 0 ? `${drinkerName} is eliminated!` : `${drinkerName} loses 1 life (${lives[drinkerId]} left).`
  return {
    ...state,
    version: state.version + 1,
    lives,
    eliminated,
    round: state.round + 1,
    holderIndex: nextHolder,
    targetIndex: null,
    poisonedChoice: 'pass',
    stage: 'choose-pass',
    turnDeadline: null,
    notice: `${reasonText} ${lostLabel} ${state.players[nextHolder]!.name}'s turn to pour!`,
  }
}

export const passThePoisonModule: GameModule<PoisonState> = {
  id: 'pass-the-poison',
  name: 'Pass the Poison',
  minPlayers: 2,
  maxPlayers: 8,
  hasPrivateState: true,

  createState(gameId, players, _settings: GameSettings, _now): PoisonState {
    if (players.length < 2 || players.length > 8) throw new Error('Pass the Poison requires 2 to 8 players.')
    const lives = Object.fromEntries(players.map((p) => [p.id, 3]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      lives,
      eliminated: [],
      round: 1,
      holderIndex: 0,
      targetIndex: null,
      poisonedChoice: 'pass',
      stage: 'choose-pass',
      turnDeadline: null,
      winnerId: null,
      walkover: false,
      notice: `${players[0]!.name} holds the two cups — secretly choose to Pass or Keep the poison!`,
    }
  },

  dispatch(state, actorId, rawAction): DispatchOutcome<PoisonState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (!isRecord(rawAction) || typeof rawAction.type !== 'string') {
      return { state, status: 'rejected', reason: 'Invalid action.' }
    }

    const holder = state.players[state.holderIndex]
    if (!holder) return { state, status: 'rejected', reason: 'No active holder.' }

    if (state.stage === 'choose-pass') {
      if (actorId !== holder.id) return { state, status: 'rejected', reason: 'Waiting for the cup holder.' }
      if (rawAction.type !== 'set-cup') return { state, status: 'rejected', reason: 'Choose Pass or Keep.' }
      const choice = rawAction.choice
      if (choice !== 'pass' && choice !== 'keep') return { state, status: 'rejected', reason: 'Invalid cup choice.' }
      const alive = aliveIndices(state).filter((i) => i !== state.holderIndex)
      let targetIdx = nextAliveIndex(state, state.holderIndex)
      if (rawAction.targetId !== undefined) {
        if (typeof rawAction.targetId !== 'string') {
          return { state, status: 'rejected', reason: 'Invalid target player.' }
        }
        const found = state.players.findIndex((p) => p.id === rawAction.targetId)
        if (found < 0 || !alive.includes(found)) {
          return { state, status: 'rejected', reason: 'Target player is not active.' }
        }
        targetIdx = found
      }
      const targetName = state.players[targetIdx]!.name
      return {
        state: {
          ...state,
          version: state.version + 1,
          poisonedChoice: choice,
          targetIndex: targetIdx,
          stage: 'choose-accept',
          notice: `${holder.name} offers a cup to ${targetName}! Accept (drink) or Swap/Reject?`,
        },
        status: 'accepted',
        reason: null,
      }
    }

    if (state.stage === 'choose-accept') {
      const target = state.targetIndex !== null ? state.players[state.targetIndex] : undefined
      if (!target || actorId !== target.id) return { state, status: 'rejected', reason: 'Waiting for the target player.' }
      if (rawAction.type !== 'respond') return { state, status: 'rejected', reason: 'Choose Accept or Swap.' }
      const decision = rawAction.decision
      if (decision !== 'accept' && decision !== 'swap') return { state, status: 'rejected', reason: 'Invalid decision.' }

      if (decision === 'accept') {
        const targetDrankPoison = state.poisonedChoice === 'pass'
        const victim = targetDrankPoison ? target.id : holder.id
        const reason = targetDrankPoison
          ? `${target.name} drank the poisoned cup!`
          : `${target.name} drank the safe cup — ${holder.name} gets their own poison!`
        return { state: applyDrink(state, victim, reason), status: 'accepted', reason: null }
      }

      const holderDrankPoison = state.poisonedChoice === 'pass'
      const victim = holderDrankPoison ? holder.id : target.id
      const reason = holderDrankPoison
        ? `${target.name} swapped back — ${holder.name} drank their own poison!`
        : `${target.name} swapped a safe cup and got the poison!`
      return { state: applyDrink(state, victim, reason), status: 'accepted', reason: null }
    }

    return { state, status: 'rejected', reason: 'Invalid stage.' }
  },

  advanceClock: (state) => ({ state, changed: false }),

  skipAway(state, playerId, now) {
    if (state.phase !== 'playing') return null
    const waitingIndex = state.stage === 'choose-pass' ? state.holderIndex : state.targetIndex
    if (waitingIndex === null || state.players[waitingIndex]?.id !== playerId) return null
    const heads = crypto.getRandomValues(new Uint8Array(1))[0]! % 2 === 0
    const action = state.stage === 'choose-pass'
      ? { type: 'set-cup', choice: heads ? 'pass' : 'keep' }
      : { type: 'respond', decision: heads ? 'accept' : 'swap' }
    return passThePoisonModule.dispatch(state, playerId, action, now).state
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const lives = { ...state.lives }
    if (previousId in lives) {
      lives[nextId] = lives[previousId] ?? 0
      delete lives[previousId]
    }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      lives,
      eliminated: state.eliminated.map((id) => (id === previousId ? nextId : id)),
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

  getPlacements(state): GamePlacement[] {
    // Survivors rank above the eliminated; among the eliminated, lasting longer ranks higher.
    const standing = (id: string) => {
      const outAt = state.eliminated.indexOf(id)
      return outAt >= 0 ? outAt : state.players.length + (state.lives[id] ?? 0)
    }
    const sorted = [...state.players].sort((a, b) => standing(b.id) - standing(a.id))
    return sorted.map((p) => ({
      playerId: p.id,
      placement: 1 + sorted.filter((o) => standing(o.id) > standing(p.id)).length,
      disqualified: false,
      points: (state.lives[p.id] ?? 0) * 100,
    }))
  },

  publicSnapshot(state): GenericPublicState {
    // Never leak poisonedChoice in publicSnapshot!
    return {
      gameKey: 'pass-the-poison',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        lives: state.lives,
        eliminated: state.eliminated,
        round: state.round,
        current: state.stage === 'choose-pass' ? state.holderIndex : (state.targetIndex ?? state.holderIndex),
        holderId: state.players[state.holderIndex]?.id ?? null,
        targetId: state.targetIndex !== null ? state.players[state.targetIndex]?.id ?? null : null,
        stage: state.stage,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    const holder = state.players[state.holderIndex]
    const isHolder = holder?.id === playerId
    return {
      gameKey: 'pass-the-poison',
      gameId: state.gameId,
      version: state.version,
      data: {
        isHolder,
        secretChoice: isHolder && state.stage === 'choose-accept' ? state.poisonedChoice : null,
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => (isRecord(raw) ? (raw as GenericPrivateState) : null),
}
