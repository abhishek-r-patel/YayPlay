import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { FitTiles, PhonePad } from '../layout'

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
    <PhonePad label="Memory Match controls" title={`${pData.pairsFound} of ${pairCount} pairs`} info={`${pData.moves} moves · ${pData.score} points`}
      notice={pData.completed ? 'All pairs found! Waiting for the others…' : null}
      board={(
        <FitTiles>
          {pData.cards.map((card, position) => (
            <button key={card.index} type="button" className={`mm-card${card.revealed ? ' face-up' : ''}${card.matched ? ' matched' : ''}`}
              disabled={disabled || card.matched || pData.completed || game.phase === 'finished'}
              aria-label={`Card ${position + 1}: ${card.matched ? `${card.symbol}, matched` : card.revealed ? `${card.symbol}, face up` : 'face down'}`}
              onClick={() => onAction({ type: 'flip', index: card.index })}>
              {card.revealed ? card.symbol : '?'}
            </button>
          ))}
        </FitTiles>
      )}
    />
  )
}
