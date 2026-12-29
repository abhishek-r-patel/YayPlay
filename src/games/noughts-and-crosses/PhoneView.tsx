import type { GenericPublicState } from '../adapter'
import type { Cell } from './logic'

export default function NoughtsPhoneView({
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
    bestOf: number; round: number; wins: Record<string, number>
    board: Cell[]; current: number; winningLine: number[] | null; notice: string | null
  }
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const myMark = myIndex === 0 ? 'X' : myIndex === 1 ? 'O' : 'Watching'
  const isMyTurn = game.phase === 'playing' && myIndex === data.current
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-phone-pad" aria-label="Noughts and Crosses controls">
      <div className="generic-phone-head">
        <strong>{myIndex === -1 ? 'Watching' : `You are ${myMark}`}</strong>
        <span>
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : isMyTurn ? 'Your turn' : `Waiting for ${game.players[data.current]?.name ?? 'opponent'}`}
        </span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      <div className="ttt-phone-grid" role="group" aria-label="Pick a square">
        {data.board.map((cell, idx) => (
          <button
            key={idx}
            type="button"
            className={`ttt-cell-btn${cell ? ` mark-${cell}` : ''}${data.winningLine?.includes(idx) ? ' win' : ''}`}
            disabled={disabled || !isMyTurn || cell !== null}
            aria-label={`Row ${Math.floor(idx / 3) + 1}, Column ${(idx % 3) + 1}${cell ? `: ${cell}` : ': empty'}`}
            onClick={() => onAction({ type: 'claim', cell: idx })}
          >
            {cell ?? ''}
          </button>
        ))}
      </div>
    </section>
  )
}
