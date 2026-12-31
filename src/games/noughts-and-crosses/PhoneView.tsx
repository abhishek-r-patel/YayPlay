import { useEffect, useState } from 'react'
import type { GenericPublicState } from '../adapter'
import type { Cell } from './logic'

function useCountdownSeconds(deadline: number | null): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (deadline === null) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [deadline])
  if (deadline === null) return null
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}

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
    board: Cell[]; current: number; winningLine: number[] | null
    lastRoundWinnerId: string | 'draw' | null
    roundPauseUntil?: number | null
    notice: string | null
  }
  const roundPauseUntil = data.roundPauseUntil ?? null
  const isPaused = game.phase === 'playing' && roundPauseUntil !== null
  const countdown = useCountdownSeconds(isPaused ? roundPauseUntil : null)
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const myMark = myIndex === 0 ? 'X' : myIndex === 1 ? 'O' : 'Watching'
  const isMyTurn = game.phase === 'playing' && !isPaused && myIndex === data.current
  const winner = game.players.find((p) => p.id === game.winnerId)
  const roundWinner = data.lastRoundWinnerId && data.lastRoundWinnerId !== 'draw'
    ? game.players.find((p) => p.id === data.lastRoundWinnerId)
    : null

  return (
    <section className={`generic-phone-pad${isMyTurn ? ' is-my-turn' : ''}`} aria-label="Noughts and Crosses controls">
      <div className="generic-phone-head">
        <strong>{myIndex === -1 ? 'Watching' : `You are ${myMark}`}</strong>
        <span>
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : isPaused
              ? `Next round in ${countdown ?? 0}s…`
              : isMyTurn ? 'Your turn' : `Waiting for ${game.players[data.current]?.name ?? 'opponent'}`}
        </span>
      </div>
      {isPaused ? (
        <div className="ttt-round-banner" role="status">
          <strong>
            {data.lastRoundWinnerId === 'draw'
              ? `Round ${data.round} was a draw!`
              : `${roundWinner?.name ?? 'Player'} won Round ${data.round}!`}
          </strong>
          <span className="ttt-round-countdown">Round {data.round + 1} in {countdown ?? 0}s</span>
        </div>
      ) : data.notice ? (
        <p className="generic-notice" role="status">{data.notice}</p>
      ) : null}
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
