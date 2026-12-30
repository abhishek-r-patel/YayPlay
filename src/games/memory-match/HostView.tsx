import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function MemoryHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    pairCount: number
    progress: Record<string, { pairsFound: number; moves: number; completed: boolean; score: number }>
    notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-game-host" aria-label="Memory Match board">
      <div className="generic-game-header">
        <h2>Memory Match · {data.pairCount} pairs</h2>
        <p className="generic-status">
          {game.phase === 'finished' ? winner ? `${winner.name} wins!` : 'Draw!' : 'Everyone flips their own board on their phone!'}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => {
          const prog = data.progress[p.id]
          return (
            <div key={p.id} className={`generic-score-chip${prog?.completed ? ' active' : ''}`}>
              <span>{p.name}</span>
              <strong>{prog?.score ?? 0} pts</strong>
              <small>{prog?.pairsFound ?? 0}/{data.pairCount} pairs · {prog?.moves ?? 0} moves</small>
            </div>
          )
        })}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D Memory Match tabletop" tableRadius={4.8} cameraPos={[0, 6.4, 5.2]} updateKey="mm-static" onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
