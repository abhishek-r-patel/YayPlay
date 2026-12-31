import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import WordReviewPanel from '../WordReviewPanel'
import type { ReviewItem } from '../wordReview'
import type { WordPrompt } from './logic'

export default function WordRushHostView({ game, onHostAction }: { game: GenericPublicState; onHostAction?: (action: unknown) => void }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: 'typing' | 'review' | 'reveal'; round: number; totalRounds: number
    prompt: WordPrompt; wordCounts: Record<string, number>
    revealUnique: Record<string, string[]> | null
    review: ReviewItem[] | null
    scores: Record<string, number>; notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-game-host" aria-label="Word Rush board">
      <div className="generic-game-header">
        <h2>Word Rush</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : `Round ${data.round}/${data.totalRounds}`}
        </p>
      </div>
      <div className="party-prompt-card">
        <span className="wr-letter-badge">{data.prompt.letter}</span>
        <h3>{data.prompt.category}</h3>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => (
          <div key={p.id} className="generic-score-chip">
            <span>{p.name}</span>
            <strong>{data.scores[p.id] ?? 0} pts</strong>
            <small>
              {data.revealUnique
                ? (data.revealUnique[p.id] ?? []).join(', ') || '0 unique'
                : `${data.wordCounts[p.id] ?? 0} words`}
            </small>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.review ? <WordReviewPanel players={game.players} review={data.review} onHostAction={onHostAction} /> : null}
      {fallback ? null : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D Word Rush tabletop" tableRadius={4.8} cameraPos={[0, 6.2, 5.2]} onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
