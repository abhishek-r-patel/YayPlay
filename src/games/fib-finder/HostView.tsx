import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function FibHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: 'writing' | 'voting' | 'reveal'; round: number; totalRounds: number
    question: string; submittedIds: string[]; choices: Array<{ id: string; text: string }>
    truth: string | null; scores: Record<string, number>; notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-game-host" aria-label="Fib Finder board">
      <div className="generic-game-header">
        <h2>Fib Finder</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : `Round ${data.round}/${data.totalRounds} · ${data.submittedIds.length}/${game.players.length} ready`}
        </p>
      </div>
      <div className="party-prompt-card">
        <h3>{data.question}</h3>
        {data.choices.length > 0 && (
          <div className="quiz-options-grid">
            {data.choices.map((c) => (
              <div key={c.id} className={`quiz-opt${data.truth && c.id === 'truth' ? ' is-correct' : ''}`}>{c.text}</div>
            ))}
          </div>
        )}
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => (
          <div key={p.id} className={`generic-score-chip${data.submittedIds.includes(p.id) ? ' active' : ''}`}>
            <span>{p.name}</span>
            <strong>{data.scores[p.id] ?? 0} pts</strong>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D Fib Finder tabletop" tableRadius={4.8} cameraPos={[0, 6.2, 5.2]} onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
