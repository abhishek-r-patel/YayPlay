import { useEffect, useRef } from 'react'
import { playSound, triggerHaptic } from '../platform/lib/sound'
import type { SoundEffect } from '../platform/lib/sound'
import type { GenericPublicState } from './adapter'
import { myMatchResult, myRoundResult, turnOrder } from './gameInfo'

/** Stages that ask every player to do something at once. */
const EVERYONE_ACTS = ['question', 'answering', 'typing', 'writing', 'voting', 'input', 'betting', 'peek', 'placing']
const TROUBLE = /snake|bust|forfeited|boom|impact|wrong|eliminated|bluffing!|drank the poisoned|got the poison/

const note = (game: GenericPublicState) => String(game.data.notice ?? game.data.lastMove ?? '')

/** The sound for a change in the game. Without a player it is the shared screen's sound. */
export function gameCue(before: GenericPublicState | null, game: GenericPublicState, playerId: string | null): SoundEffect | null {
  const fresh = !before || before.gameId !== game.gameId
  if (game.phase === 'finished') {
    if (!fresh && before.phase === 'finished') return null
    return playerId === null || myMatchResult(game, playerId).tone === 'good' ? 'winFanfare' : 'matchOver'
  }
  if (game.nextRound) {
    if (!fresh && before.nextRound) return null
    if (playerId === null) return game.roundPoints?.every((points) => points <= 0) ? 'wrong' : 'right'
    const tone = myRoundResult(game, playerId)?.tone
    return tone === 'good' ? 'right' : tone === 'bad' ? 'wrong' : null
  }
  const current = turnOrder(game).current?.id ?? null
  const turnChanged = fresh || (turnOrder(before).current?.id ?? null) !== current
  const stageChanged = fresh || before.data.stage !== game.data.stage || before.data.round !== game.data.round
  const mine = current !== null && (playerId === null || current === playerId)
  if (!fresh && playerId === null && note(before) !== note(game) && TROUBLE.test(note(game).toLowerCase())) return 'wrong'
  if (mine && turnChanged) return 'yourTurn'
  if (stageChanged && EVERYONE_ACTS.includes(String(game.data.stage))) return 'yourTurn'
  // The shared screen clicks for each move; phones stay quiet so a full room is not a racket.
  return !fresh && playerId === null && note(before) !== note(game) ? 'cardPlay' : null
}

export function useGameSounds(game: GenericPublicState, playerId: string | null): void {
  const last = useRef<GenericPublicState | null>(null)
  useEffect(() => {
    const cue = gameCue(last.current, game, playerId)
    last.current = game
    if (!cue) return
    playSound(cue)
    if (playerId !== null) triggerHaptic(cue === 'yourTurn' ? [60, 40, 60] : cue === 'winFanfare' ? [80, 50, 80, 50, 160] : 40)
  }, [game, playerId])
}
