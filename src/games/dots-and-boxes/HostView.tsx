import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function DotsAndBoxesHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    size: number
    hEdges: Record<string, string>
    vEdges: Record<string, string>
    boxes: Record<string, string>
    scores: Record<string, number>
    current: number
    notice: string | null
  }
  const colorOf = (id: string | undefined) => game.players.find((p) => p.id === id)?.color ?? '#94a3b8'
  const initialOf = (id: string | undefined) => (game.players.find((p) => p.id === id)?.name ?? '?').slice(0, 1).toUpperCase()
  const winner = game.players.find((p) => p.id === game.winnerId)
  const cols = `repeat(${data.size}, 18px 64px) 18px`
  const rows = `repeat(${data.size}, 18px 64px) 18px`

  return (
    <section className="generic-game-host" aria-label="Dots and Boxes board">
      <div className="generic-game-header">
        <h2>Dots and Boxes · {data.size}×{data.size}</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : `${game.players[data.current]?.name ?? 'Player'}'s turn`}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p, idx) => (
          <div key={p.id} className={`generic-score-chip${idx === data.current && game.phase === 'playing' ? ' active' : ''}`}>
            <span><i className="dab-dot-swatch" style={{ background: p.color }} /> {p.name}</span>
            <strong>{data.scores[p.id] ?? 0} box{(data.scores[p.id] ?? 0) === 1 ? '' : 'es'}</strong>
          </div>
        ))}
      </div>
      <div className="dab-board-wrap">
        <div className="dab-grid" style={{ gridTemplateColumns: cols, gridTemplateRows: rows }}>
          {Array.from({ length: data.size * 2 + 1 }, (_, gr) =>
            Array.from({ length: data.size * 2 + 1 }, (_, gc) => {
              const r = Math.floor(gr / 2)
              const c = Math.floor(gc / 2)
              if (gr % 2 === 0 && gc % 2 === 0) return <span key={`${gr}-${gc}`} className="dab-dot" />
              if (gr % 2 === 0 && gc % 2 === 1) {
                const owner = data.hEdges[`${r},${c}`]
                return <span key={`${gr}-${gc}`} className={`dab-edge-h${owner ? ' claimed' : ''}`} style={owner ? { background: colorOf(owner) } : undefined} />
              }
              if (gr % 2 === 1 && gc % 2 === 0) {
                const owner = data.vEdges[`${r},${c}`]
                return <span key={`${gr}-${gc}`} className={`dab-edge-v${owner ? ' claimed' : ''}`} style={owner ? { background: colorOf(owner) } : undefined} />
              }
              const boxOwner = data.boxes[`${r},${c}`]
              return (
                <span
                  key={`${gr}-${gc}`}
                  className={`dab-box${boxOwner ? ' owned' : ''}`}
                  style={boxOwner ? { background: `${colorOf(boxOwner)}33`, borderColor: colorOf(boxOwner) } : undefined}
                >
                  {boxOwner ? initialOf(boxOwner) : ''}
                </span>
              )
            }),
          )}
        </div>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Dots and Boxes tabletop"
          tableRadius={4.8}
          cameraPos={[0, 6.2, 5.2]}
          updateKey={`${Object.keys(data.hEdges).length}-${Object.keys(data.vEdges).length}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
