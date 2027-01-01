import { NEXT_ROUND_MS, isRecord } from './adapter'
import type { DispatchOutcome, GameModule, GamePlayer } from './adapter'

type Auto = {
  nextAt: number | null
  /** Points each player had when the round began, by player index. */
  before: number[]
  /** Points each player made in the round just finished, or null while it is being played. */
  gained: number[] | null
}
type RoundState = { version: number; phase: string; stage: string; players: GamePlayer[] }

/**
 * Starts the next round by itself after a short look at the results, so nobody has to tap and
 * nobody can rush the others. Only the host screen may skip the wait.
 */
export function autoNext<S extends RoundState>(inner: GameModule<S>, waitingStage = 'reveal'): GameModule<S> {
  const auto = (state: S) => (state as S & { auto?: Auto }).auto
  const withAuto = (state: S, value: Auto): S => ({ ...state, auto: value })
  const settled = (state: S) => state.stage === waitingStage
  const waiting = (state: S) => state.phase === 'playing' && settled(state)

  const points = (state: S): number[] => {
    const scored = new Map(inner.getPlacements(state).map((entry) => [entry.playerId, entry.points]))
    return state.players.map((player) => scored.get(player.id) ?? 0)
  }

  /** Notes when a round ends or starts, whichever action caused it. */
  const track = (from: S, to: S, now: number): S => {
    if (to === from) return to
    const before = auto(from)?.before ?? points(from)
    if (settled(to) && !settled(from)) {
      const total = points(to)
      return withAuto(to, {
        nextAt: waiting(to) ? now + NEXT_ROUND_MS : null,
        before,
        gained: total.map((value, index) => value - (before[index] ?? 0)),
      })
    }
    if (!settled(to) && settled(from)) return withAuto(to, { nextAt: null, before: points(to), gained: null })
    return withAuto(to, auto(from) ?? { nextAt: null, before, gained: null })
  }

  const tracked = (from: S, outcome: DispatchOutcome<S>, now: number): DispatchOutcome<S> =>
    ({ ...outcome, state: track(from, outcome.state, now) })

  const next = (state: S, now: number) =>
    tracked(state, inner.dispatch(state, state.players[0]!.id, { type: 'next-round' }, now), now)

  return {
    ...inner,

    createState(gameId, players, settings, now) {
      const state = inner.createState(gameId, players, settings, now)
      return withAuto(state, { nextAt: null, before: points(state), gained: null })
    },

    dispatch(state, actorId, rawAction, now) {
      if (isRecord(rawAction) && rawAction.type === 'next-round') {
        return { state, status: 'rejected', reason: 'The next round starts by itself.' }
      }
      return tracked(state, inner.dispatch(state, actorId, rawAction, now), now)
    },

    hostAction(state, action, now) {
      if (isRecord(action) && action.type === 'next-round') {
        return waiting(state) ? next(state, now) : { state, status: 'rejected', reason: 'This round is not over yet.' }
      }
      return inner.hostAction
        ? tracked(state, inner.hostAction(state, action, now), now)
        : { state, status: 'rejected', reason: 'There is nothing to do.' }
    },

    advanceClock(state, now) {
      if (!waiting(state)) {
        const result = inner.advanceClock(state, now)
        return { ...result, state: track(state, result.state, now) }
      }
      const nextAt = auto(state)?.nextAt ?? null
      if (nextAt === null) {
        // A match saved before this timer existed resumes without one.
        const started = { ...state, version: state.version + 1 }
        return {
          state: withAuto(started, { nextAt: now + NEXT_ROUND_MS, before: points(state), gained: null }),
          changed: true,
        }
      }
      return now < nextAt ? { state, changed: false } : { state: next(state, now).state, changed: true }
    },

    setConnection: (state, playerId, connected, now) =>
      track(state, inner.setConnection(state, playerId, connected, now), now),

    skipAway: inner.skipAway && ((state, playerId, now) => {
      const skipped = inner.skipAway!(state, playerId, now)
      return skipped && track(state, skipped, now)
    }),

    getTurnDeadline: (state) => (waiting(state) ? auto(state)?.nextAt ?? null : inner.getTurnDeadline(state)),

    publicSnapshot(state) {
      const shown = inner.publicSnapshot(state)
      const { nextAt = null, gained = null } = auto(state) ?? {}
      return {
        ...shown,
        turnDeadline: waiting(state) ? nextAt : shown.turnDeadline,
        nextRound: waiting(state),
        ...(gained ? { roundPoints: gained } : {}),
      }
    },
  }
}
