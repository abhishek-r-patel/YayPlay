import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import WordReviewPanel from '../WordReviewPanel'
import type { ReviewItem } from '../wordReview'
import type { CrunchPrompt } from './logic'

export default function CategoryCrunchHostView({ game, onHostAction }: { game: GenericPublicState; onHostAction?: (action: unknown) => void }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: 'answering' | 'review' | 'reveal'; round: number; totalRounds: number
    prompt: CrunchPrompt; answeredIds: string[]
    reveal: Record<string, string> | null; lastPoints: Record<string, number> | null
    review: ReviewItem[] | null
    scores: Record<string, number>; notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-game-host" aria-label="Category Crunch board">
      <div className="generic-game-header">
        <h2>Category Crunch</h2>
        <p className="generic-status">
          {game.phase === 'finished' ? winner ? `${winner.name} wins!` : 'Draw!' : `Round ${data.round}/${data.totalRounds} · ${data.answeredIds.length}/${game.players.length} locked`}
        </p>
      </div>
      <div className="party-prompt-card">
        <span className="wr-letter-badge">{data.prompt.letter}</span>
        <h3>{data.prompt.category}</h3>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => (
          <div key={p.id} className={`generic-score-chip${data.answeredIds.includes(p.id) ? ' active' : ''}`}>
            <span>{p.name}</span>
            <strong>{data.scores[p.id] ?? 0} pts</strong>
            {data.reveal ? <small>{data.reveal[p.id] || '—'} (+{data.lastPoints?.[p.id] ?? 0})</small> : null}
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.review ? <WordReviewPanel players={game.players} review={data.review} onHostAction={onHostAction} /> : null}
      {fallback ? null : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D Category Crunch tabletop" tableRadius={4.8} cameraPos={[0, 6.2, 5.2]} updateKey={`${data.round}-${data.stage}`} onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
