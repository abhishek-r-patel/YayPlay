import { Dices } from 'lucide-react'
import type { GenericPublicState } from '../adapter'
import { ordinal } from '../gameInfo'
import { PhonePad } from '../layout'
import { DieFace2D } from './DieFace2D'
import SnakesBoard from './SnakesBoard'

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
    positions: Record<string, number>
    finishedOrder?: string[]
    current: number; lastRoll: number | null; lastMove: string | null
  }
  const finishedOrder = data.finishedOrder ?? []
  const myFinishRank = finishedOrder.indexOf(playerId)
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const myPos = data.positions[playerId] ?? 1
  const isMyTurn = game.phase === 'playing' && myFinishRank === -1 && myIndex === data.current

  return (
    <PhonePad
      label="Snakes and Ladders controls"
      title={`You are on ${myPos}`}
      info={myFinishRank !== -1 ? `Finished ${ordinal(myFinishRank + 1)}!` : `${100 - myPos} to go`}
      notice={data.lastMove}
      board={<SnakesBoard game={game} />}
    >
      <div className="roll-row">
        <DieFace2D value={data.lastRoll} size={56} />
        <button type="button" className="button button-primary big-action" disabled={disabled || !isMyTurn} onClick={() => onAction({ type: 'roll' })}>
          <Dices aria-hidden="true" />{isMyTurn ? 'Roll die' : 'Wait for your turn'}
        </button>
      </div>
    </PhonePad>
  )
}
