import type { GenericPublicState } from '../adapter'
import { COLS } from './logic'
import type { Disc } from './logic'

export default function FourPhoneView({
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
    board: Disc[]; current: 0 | 1; notice: string | null
  }
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const isMyTurn = game.phase === 'playing' && myIndex === data.current
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-phone-pad" aria-label="Four in a Row controls">
      <div className="generic-phone-head">
        <strong>{myIndex === -1 ? 'Watching' : <><i className={`disc-dot disc-${myIndex}`} /> {myIndex === 0 ? 'Coral disc' : 'Gold disc'}</>}</strong>
        <span>
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : isMyTurn ? 'Tap a column to drop' : `Waiting for ${game.players[data.current]?.name ?? 'opponent'}`}
        </span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      <div className="c4-phone-cols" role="group" aria-label="Drop a disc">
        {Array.from({ length: COLS }, (_, col) => {
          const full = data.board[col] !== null
          return (
            <button
              key={col}
              type="button"
              className="c4-col-btn"
              disabled={disabled || !isMyTurn || full}
              aria-label={`Drop in column ${col + 1}${full ? ' (full)' : ''}`}
              onClick={() => onAction({ type: 'drop', col })}
            >
              <span>↓</span>
              <strong>{col + 1}</strong>
            </button>
          )
        })}
      </div>
    </section>
  )
}
