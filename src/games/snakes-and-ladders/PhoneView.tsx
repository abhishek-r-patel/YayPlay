import { Dices } from 'lucide-react'
import type { GenericPublicState } from '../adapter'
import { BOARD_PRESETS } from './logic'
import type { BoardPresetId } from './logic'
import { DieFace2D } from './DieFace2D'

function ordinal(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

export default function SnakesPhoneView({
  game,
  playerId,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as {
    presetId: BoardPresetId; positions: Record<string, number>
    finishedOrder?: string[]
    current: number; lastRoll: number | null; lastMove: string | null
  }
  const finishedOrder = data.finishedOrder ?? []
  const myFinishRank = finishedOrder.indexOf(playerId)
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const myPos = data.positions[playerId] ?? 1
  const isMyTurn = game.phase === 'playing' && myFinishRank === -1 && myIndex === data.current
  const winner = game.players.find((p) => p.id === game.winnerId)
  const preset = BOARD_PRESETS[data.presetId]

  return (
    <section className={`generic-phone-pad${isMyTurn ? ' is-my-turn' : ''}`} aria-label="Snakes and Ladders controls">
      <div className="generic-phone-head">
        <strong>Square {myPos} / 100</strong>
        <span>
          {game.phase === 'finished'
            ? winner?.id === playerId ? 'You win!' : `${winner?.name ?? 'Player'} won`
            : myFinishRank !== -1
              ? `Finished ${ordinal(myFinishRank + 1)}!`
              : isMyTurn ? 'Your turn to roll' : `Waiting for ${game.players[data.current]?.name ?? 'player'}`}
        </span>
      </div>
      <p className="generic-notice" role="status">{data.lastMove ?? `Board: ${preset.label}`}</p>
      <div className="snl-phone-roll-row">
        <div className={`snl-die-display${data.lastRoll ? ' has-roll' : ''}`} aria-label="Last die roll">
          <DieFace2D value={data.lastRoll} size={64} />
        </div>
        <button
          type="button"
          className="button button-primary generic-big-action snl-roll-btn"
          disabled={disabled || !isMyTurn}
          onClick={() => onAction({ type: 'roll' })}
        >
          <Dices aria-hidden="true" />
          {game.phase === 'finished'
            ? 'Game finished'
            : myFinishRank !== -1
              ? `Finished ${ordinal(myFinishRank + 1)}`
              : isMyTurn
                ? 'Roll die'
                : 'Waiting…'}
        </button>
      </div>
    </section>
  )
}
