import type { GenericPublicState } from '../adapter'
import type { SnapCard } from './logic'

export default function SnapPhoneView({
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
    deckCount: number
    pileSize: number
    topCard: SnapCard | null
    snapWindowOpen: boolean
    scores: Record<string, number>
    notice: string | null
  }
  return (
    <section className="generic-game-phone" aria-label="Snap! controller">
      <div className="generic-phone-header">
        <h2>Snap!</h2>
        <p>Pile: <strong>{data.pileSize}</strong> · Deck: <strong>{data.deckCount}</strong> · Yours: <strong>{data.scores[playerId] ?? 0}</strong></p>
      </div>
      <div className="snap-phone-preview">
        {data.topCard ? (
          <span className={`snap-card top ${data.topCard.color}`}>
            {data.topCard.rank}{data.topCard.suit}
          </span>
        ) : <span className="snap-card empty">Waiting…</span>}
      </div>
      <button
        type="button"
        className={`button snap-big-btn${data.snapWindowOpen ? ' is-live' : ''}`}
        disabled={disabled || game.phase !== 'playing'}
        onClick={() => onAction({ type: 'snap' })}
      >
        SNAP!
      </button>
      <p className="generic-notice">No false-snap penalty — tap fast when ranks match!</p>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
