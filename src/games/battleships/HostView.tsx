import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function BattleshipsHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    gridSize: number
    publicFleets: Record<string, { hits: string[]; misses: string[]; intact: number; total: number }>
    eliminated: string[]
    current: number
    notice: string | null
    stage: 'placing' | 'battle'
    ready: string[]
  }
  const winner = game.players.find((p) => p.id === game.winnerId)
  const placing = data.stage === 'placing' && game.phase === 'playing'

  return (
    <section className="generic-game-host" aria-label="Battleships board">
      <div className="generic-game-header">
        <h2>Battleships · {data.gridSize}×{data.gridSize}</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Battle over!'
            : placing
              ? `Placing ships: ${data.ready.length} of ${game.players.length} ready`
              : `${game.players[data.current]?.name ?? 'Captain'}'s turn to fire`}
        </p>
      </div>
      <div className="bs-fleets-row">
        {game.players.map((p, idx) => {
          const f = data.publicFleets[p.id] ?? { hits: [], misses: [], intact: 0, total: 0 }
          const out = data.eliminated.includes(p.id)
          return (
            <div key={p.id} className={`bs-fleet-card${!placing && idx === data.current && game.phase === 'playing' ? ' active' : ''}${out ? ' eliminated' : ''}`}>
              <div className="bs-fleet-head">
                <strong>{p.name}</strong>
                <span>{out ? 'SUNK' : placing ? (data.ready.includes(p.id) ? 'Ready' : 'Placing…') : `${f.intact}/${f.total} left`}</span>
              </div>
              <div className="bs-mini-grid" style={{ gridTemplateColumns: `repeat(${data.gridSize}, 1fr)` }}>
                {Array.from({ length: data.gridSize * data.gridSize }, (_, i) => {
                  const r = Math.floor(i / data.gridSize)
                  const c = i % data.gridSize
                  const ck = `${r},${c}`
                  const isHit = f.hits.includes(ck)
                  const isMiss = f.misses.includes(ck)
                  return <span key={ck} className={`bs-mini-cell${isHit ? ' hit' : isMiss ? ' miss' : ''}`} />
                })}
              </div>
            </div>
          )
        })}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Battleships tabletop"
          tableRadius={4.8}
          cameraPos={[0, 6.2, 5.2]}
          updateKey={`${Object.values(data.publicFleets).map((f) => f.hits.length + f.misses.length).join('-')}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
