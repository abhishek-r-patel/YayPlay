import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import DotsBoard, { type DotsData } from './DotsBoard'

export default function DotsAndBoxesPhoneView({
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
  const data = game.data as DotsData
  const isTurn = game.phase === 'playing' && game.players[data.current]?.id === playerId

  return (
    <PhonePad
      label="Dots and Boxes controller"
      title={isTurn ? 'Tap a line between two dots' : 'Waiting'}
      info={`Your boxes: ${data.scores[playerId] ?? 0}`}
      notice={data.notice}
      board={<DotsBoard game={game} canDraw={isTurn && !disabled} onEdge={(o, r, c) => onAction({ type: 'edge', o, r, c })} />}
    />
  )
}
