import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import { DieFace2D } from '../snakes-and-ladders/DieFace2D'
import LudoBoard from './LudoBoard'
import { HOME_PROGRESS, SEAT_COLORS, SEAT_SHAPES, legalTokenIndices } from './logic'

export default function LudoPhoneView({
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
    tokens: Record<string, number[]>; current: number; awaitingMove: boolean
    lastRoll: number | null; finishedOrder: string[]; notice: string | null
  }
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const myTokens = data.tokens[playerId] ?? []
  const isMyTurn = game.phase === 'playing' && myIndex === data.current
  const legal = isMyTurn && data.awaitingMove && data.lastRoll !== null
    ? legalTokenIndices(myTokens, data.lastRoll)
    : []
  const finishedRank = data.finishedOrder.indexOf(playerId)

  return (
    <PhonePad
      label="Ludo Blitz controls"
      title={myIndex === -1 ? 'Watching' : <>You are <i className="seat-sign" style={{ background: SEAT_COLORS[myIndex % 4] }}>{SEAT_SHAPES[myIndex % 4]}</i></>}
      info={finishedRank >= 0 ? `Finished number ${finishedRank + 1}` : isMyTurn && data.awaitingMove ? 'Pick a token to move' : undefined}
      notice={data.notice}
      board={<LudoBoard game={game} />}
    >
      <div className="roll-row">
        <DieFace2D value={data.lastRoll} size={56} />
        {isMyTurn && data.awaitingMove ? (
          <div className="ludo-token-grid">
            {myTokens.map((progress, idx) => (
              <button key={idx} type="button" className="button button-primary" disabled={disabled || !legal.includes(idx)}
                onClick={() => onAction({ type: 'move', tokenIndex: idx })}>
                <strong>Token {idx + 1}</strong>
                <span>{progress === -1 ? 'Start' : progress === HOME_PROGRESS ? 'Home' : progress > 50 ? `Nearly home` : `${HOME_PROGRESS - progress} to go`}</span>
              </button>
            ))}
          </div>
        ) : (
          <button type="button" className="button button-primary big-action" disabled={disabled || !isMyTurn} onClick={() => onAction({ type: 'roll' })}>
            {isMyTurn ? 'Roll die' : 'Wait for your turn'}
          </button>
        )}
      </div>
    </PhonePad>
  )
}
