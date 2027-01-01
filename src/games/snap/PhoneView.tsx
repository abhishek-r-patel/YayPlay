import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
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
    <PhonePad label="Snap! controller" title={`You have won ${data.scores[playerId] ?? 0} cards`} info={`${data.pileSize} in the pile`} notice={data.notice}>
      <div className="snap-phone-preview">
        {data.topCard ? (
          <span className={`snap-card top ${data.topCard.color}`}><span>{data.topCard.rank}</span><small>{data.topCard.suit}</small></span>
        ) : <span className="snap-card empty">Waiting…</span>}
      </div>
      <button type="button" className={`button fill-action snap-big-btn${data.snapWindowOpen ? ' is-live' : ''}`}
        disabled={disabled || game.phase !== 'playing'} onClick={() => onAction({ type: 'snap' })}>SNAP!</button>
      <p className="pad-hint">Tap when two cards in a row match. A wrong tap costs nothing.</p>
    </PhonePad>
  )
}
