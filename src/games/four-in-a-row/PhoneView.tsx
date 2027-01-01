import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import FourBoard from './FourBoard'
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
  const data = game.data as { board: Disc[]; current: 0 | 1; winningCells: number[] | null; notice: string | null }
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const isMyTurn = game.phase === 'playing' && myIndex === data.current

  return (
    <PhonePad
      label="Four in a Row controls"
      title={myIndex === -1 ? 'Watching' : <><i className={`seat-disc disc-${myIndex}`} aria-hidden="true" /> You are {myIndex === 0 ? 'red' : 'yellow'}</>}
      info={isMyTurn ? 'Tap a column' : undefined}
      notice={data.notice}
      board={<FourBoard board={data.board} winningCells={data.winningCells} canDrop={isMyTurn && !disabled} onDrop={(col) => onAction({ type: 'drop', col })} />}
    />
  )
}
