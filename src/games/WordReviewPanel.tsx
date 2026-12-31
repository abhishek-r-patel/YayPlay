import type { GamePlayer } from './adapter'
import type { ReviewItem } from './wordReview'

export default function WordReviewPanel({
  players,
  review,
  onHostAction,
}: {
  players: GamePlayer[]
  review: ReviewItem[]
  /** Only the host screen passes this; other screens see the list without controls. */
  onHostAction?: (action: unknown) => void
}) {
  return (
    <section className="word-review" aria-label="Words to check">
      <h3>Not on the list — {onHostAction ? 'do these count?' : 'the host is checking'}</h3>
      <ul>
        {review.map((item, index) => (
          <li key={`${item.playerId}-${item.word}`}>
            <span><strong>{item.word}</strong> · {players.find((p) => p.id === item.playerId)?.name ?? 'Player'}</span>
            {onHostAction ? (
              <button
                type="button"
                className={`button ${item.accepted ? 'button-primary' : 'button-secondary'}`}
                aria-pressed={item.accepted}
                onClick={() => onHostAction({ type: 'judge', index, accepted: !item.accepted })}
              >
                {item.accepted ? 'Counts' : 'Accept'}
              </button>
            ) : <span>{item.accepted ? 'Counts' : 'Waiting'}</span>}
          </li>
        ))}
      </ul>
      {onHostAction && (
        <button type="button" className="button button-primary" onClick={() => onHostAction({ type: 'confirm' })}>
          Score the round
        </button>
      )}
    </section>
  )
}
