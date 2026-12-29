import type { GenericPublicState } from '../adapter'
import { BOARD_PRESETS } from './logic'
import type { BoardPresetId } from './logic'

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
    current: number; lastRoll: number | null; lastMove: string | null
  }
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const myPos = data.positions[playerId] ?? 1
  const isMyTurn = game.phase === 'playing' && myIndex === data.current
  const winner = game.players.find((p) => p.id === game.winnerId)
  const preset = BOARD_PRESETS[data.presetId]

  return (
    <section className="generic-phone-pad" aria-label="Snakes and Ladders controls">
      <div className="generic-phone-head">
        <strong>Square {myPos} / 100</strong>
        <span>
          {game.phase === 'finished'
            ? winner?.id === playerId ? 'You win!' : `${winner?.name ?? 'Player'} won`
            : isMyTurn ? 'Your turn to roll' : `Waiting for ${game.players[data.current]?.name ?? 'player'}`}
        </span>
      </div>
      <p className="generic-notice" role="status">{data.lastMove ?? `Board: ${preset.label}`}</p>
      <div className="snl-die-display" aria-label="Last die roll">
        {data.lastRoll ?? '–'}
      </div>
      <button
        type="button"
        className="btn-primary generic-big-action"
        disabled={disabled || !isMyTurn}
        onClick={() => onAction({ type: 'roll' })}
      >
        Roll die
      </button>
    </section>
  )
}
