import type { GenericPublicState } from '../adapter'
import { Fit } from '../layout'

export type DotsData = {
  size: number
  hEdges: Record<string, string>
  vEdges: Record<string, string>
  boxes: Record<string, string>
  scores: Record<string, number>
  current: number
  notice: string | null
}

/** The grid of dots. With onEdge the open lines can be tapped. */
export default function DotsBoard({ game, onEdge, canDraw = false }: {
  game: GenericPublicState
  onEdge?: (o: 'h' | 'v', r: number, c: number) => void
  canDraw?: boolean
}) {
  const data = game.data as DotsData
  const owner = (id: string) => game.players.find((p) => p.id === id)
  const colorOf = (id: string) => owner(id)?.color ?? '#94a3b8'
  const tracks = `repeat(${data.size}, 1fr 4fr) 1fr`
  const side = data.size * 2 + 1

  return (
    <Fit>
      <div className="dab-grid" style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}>
        {Array.from({ length: side * side }, (_, i) => {
          const row = Math.floor(i / side)
          const col = i % side
          const r = Math.floor(row / 2)
          const c = Math.floor(col / 2)
          if (row % 2 === 0 && col % 2 === 0) return <span key={i} className="dab-dot" />
          if (row % 2 === 1 && col % 2 === 1) {
            const won = data.boxes[`${r},${c}`]
            return (
              <span key={i} className={`dab-box${won ? ' owned' : ''}`}
                style={won ? { background: `${colorOf(won)}33`, borderColor: colorOf(won) } : undefined}>
                {won ? (owner(won)?.name ?? '?').slice(0, 1).toUpperCase() : ''}
              </span>
            )
          }
          const o = row % 2 === 0 ? 'h' : 'v'
          const drawnBy = (o === 'h' ? data.hEdges : data.vEdges)[`${r},${c}`]
          const look = {
            className: `dab-edge-${o}${drawnBy ? ' claimed' : ''}${onEdge ? ' dab-btn' : ''}`,
            style: drawnBy ? { background: colorOf(drawnBy) } : undefined,
          }
          return onEdge ? (
            <button key={i} type="button" {...look} disabled={!canDraw || Boolean(drawnBy)}
              aria-label={`${o === 'h' ? 'Horizontal' : 'Vertical'} edge row ${r + 1} column ${c + 1}`}
              onClick={() => onEdge(o, r, c)} />
          ) : <span key={i} {...look} />
        })}
      </div>
    </Fit>
  )
}
