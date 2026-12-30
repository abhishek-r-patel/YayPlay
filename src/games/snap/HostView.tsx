import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import type { SnapCard } from './logic'

export default function SnapHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    deckCount: number
    pileSize: number
    topCard: SnapCard | null
    prevCard: SnapCard | null
    snapWindowOpen: boolean
    scores: Record<string, number>
    lastSnapLabel: string | null
    notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-game-host" aria-label="Snap! board">
      <div className="generic-game-header">
        <h2>Snap! · {data.deckCount} left in deck</h2>
        <p className="generic-status">
          {game.phase === 'finished' ? winner ? `${winner.name} wins!` : 'Draw!' : `Center pile: ${data.pileSize} cards`}
        </p>
      </div>
      <div className={`snap-pile-arena${data.snapWindowOpen ? ' match-live' : ''}`}>
        {data.prevCard ? (
          <div className={`snap-card prev ${data.prevCard.color}`}>
            <span>{data.prevCard.rank}</span>
            <small>{data.prevCard.suit}</small>
          </div>
        ) : <div className="snap-card empty">—</div>}
        {data.topCard ? (
          <div className={`snap-card top ${data.topCard.color}`}>
            <span>{data.topCard.rank}</span>
            <small>{data.topCard.suit}</small>
          </div>
        ) : <div className="snap-card empty">DEAL</div>}
        {data.snapWindowOpen ? <div className="snap-callout">SNAP!</div> : null}
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => (
          <div key={p.id} className="generic-score-chip">
            <span>{p.name}</span>
            <strong>{data.scores[p.id] ?? 0} cards</strong>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Snap tabletop"
          tableRadius={4.8}
          cameraPos={[0, 6.2, 5.2]}
          updateKey={`${data.pileSize}-${data.snapWindowOpen}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
