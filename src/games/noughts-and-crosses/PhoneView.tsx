import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import type { Cell } from './logic'
import NoughtsBoard from './NoughtsBoard'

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
    board: Cell[]; current: number; winningLine: number[] | null
    lastRoundWinnerId: string | 'draw' | null
    roundPauseUntil?: number | null
    notice: string | null
  }
  const isPaused = game.phase === 'playing' && data.roundPauseUntil != null
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const isMyTurn = game.phase === 'playing' && !isPaused && myIndex === data.current
  const roundText = data.lastRoundWinnerId === 'draw' ? 'This round is a draw!'
    : data.lastRoundWinnerId === playerId ? 'You won the round!'
      : `${game.players.find((p) => p.id === data.lastRoundWinnerId)?.name ?? 'Player'} won the round`

  return (
    <PhonePad
      label="Noughts and Crosses controls"
      title={isPaused ? roundText : myIndex === -1 ? 'Watching' : `You are ${myIndex === 0 ? 'X' : 'O'}`}
      info={isMyTurn ? 'Tap a square' : undefined}
      notice={data.notice}
      board={<NoughtsBoard board={data.board} winningLine={data.winningLine} canPick={isMyTurn && !disabled} onPick={(cell) => onAction({ type: 'claim', cell })} />}
    />
  )
}
