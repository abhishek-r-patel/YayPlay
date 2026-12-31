import type { GenericPrivateState, GenericPublicState } from '../adapter'

export default function MemoryPhoneView({
  game,
  privateState,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const pData = (privateState?.data ?? { cards: [], pairsFound: 0, moves: 0, score: 0, completed: false }) as {
    cards: Array<{ index: number; revealed: boolean; symbol: string; matched: boolean }>
    pairsFound: number; moves: number; score: number; completed: boolean
  }
  const pairCount = (game.data.pairCount as number) ?? 8

  return (
    <section className="generic-phone-pad" aria-label="Memory Match controls">
      <div className="generic-phone-head">
        <strong>{pData.pairsFound}/{pairCount} pairs</strong>
        <span>{pData.moves} moves · {pData.score} pts</span>
      </div>
      <div className="mm-grid">
        {pData.cards.map((card, position) => (
          <button
            key={card.index}
            type="button"
            className={`mm-card${card.revealed ? ' face-up' : ''}${card.matched ? ' matched' : ''}`}
            disabled={disabled || card.matched || pData.completed || game.phase === 'finished'}
            aria-label={`Card ${position + 1}: ${card.matched ? `${card.symbol}, matched` : card.revealed ? `${card.symbol}, face up` : 'face down'}`}
            onClick={() => onAction({ type: 'flip', index: card.index })}
          >
            {card.revealed ? card.symbol : '?'}
          </button>
        ))}
      </div>
      {pData.completed ? <p className="generic-status">Board cleared! Final score: {pData.score}</p> : null}
    </section>
  )
}
