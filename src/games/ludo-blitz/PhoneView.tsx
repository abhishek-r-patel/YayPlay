import type { GenericPublicState } from '../adapter'
import { HOME_PROGRESS, SEAT_SHAPES, legalTokenIndices } from './logic'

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
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-phone-pad" aria-label="Ludo Blitz controls">
      <div className="generic-phone-head">
        <strong>{SEAT_SHAPES[Math.max(0, myIndex) % 4]} Your tokens</strong>
        <span>
          {game.phase === 'finished'
            ? winner?.id === playerId ? 'You win!' : `${winner?.name ?? 'Player'} won`
            : finishedRank >= 0
              ? `Finished #${finishedRank + 1}`
              : isMyTurn
                ? data.awaitingMove ? 'Pick a token to move' : 'Roll the die'
                : `Waiting for ${game.players[data.current]?.name ?? 'player'}`}
        </span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      <div className="snl-die-display" aria-label="Last die roll">
        {data.lastRoll ?? '–'}
      </div>
      {isMyTurn && !data.awaitingMove ? (
        <button
          type="button"
          className="btn-primary generic-big-action"
          disabled={disabled}
          onClick={() => onAction({ type: 'roll' })}
        >
          Roll die
        </button>
      ) : null}
      <div className="ludo-token-grid">
        {myTokens.map((progress, idx) => {
          const canMove = legal.includes(idx)
          const label = progress === -1
            ? 'In yard (need 6)'
            : progress === HOME_PROGRESS
              ? 'Home!'
              : progress > 50
                ? `Home lane (${progress - 50}/6)`
                : `Step ${progress}/50`
          return (
            <button
              key={idx}
              type="button"
              className="btn-secondary ludo-token-btn"
              disabled={disabled || !canMove}
              onClick={() => onAction({ type: 'move', tokenIndex: idx })}
            >
              <strong>Token {idx + 1}</strong>
              <span>{label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
