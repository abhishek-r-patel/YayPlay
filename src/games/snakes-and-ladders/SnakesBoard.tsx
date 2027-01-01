import type { GenericPublicState } from '../adapter'
import { Fit } from '../layout'
import { BOARD_PRESETS, squareToGrid } from './logic'
import type { BoardPresetId } from './logic'

function cellCenterPct(square: number): [number, number] {
  const { row, col } = squareToGrid(square)
  return [(col + 0.5) * 10, (row + 0.5) * 10]
}

function SnakesFallbackOverlay({ presetId }: { presetId: BoardPresetId }) {
  const preset = BOARD_PRESETS[presetId]
  return (
    <svg
      className="snl-fallback-overlay"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {/* Ladders: rails + rungs */}
      {Object.entries(preset.ladders).map(([from, to]) => {
        const [x1, y1] = cellCenterPct(Number(from))
        const [x2, y2] = cellCenterPct(to)
        const dx = x2 - x1
        const dy = y2 - y1
        const len = Math.hypot(dx, dy) || 1
        const nx = (-dy / len) * 1.15
        const ny = (dx / len) * 1.15
        const rungs = Math.max(3, Math.floor(len / 5.5))
        return (
          <g key={`ladder-${from}-${to}`} className="snl-svg-ladder">
            <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#6b421c" strokeWidth="1.05" strokeLinecap="round" />
            <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#6b421c" strokeWidth="1.05" strokeLinecap="round" />
            <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#c89248" strokeWidth="0.55" strokeLinecap="round" />
            <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#c89248" strokeWidth="0.55" strokeLinecap="round" />
            {Array.from({ length: rungs - 1 }, (_, i) => {
              const t = (i + 1) / rungs
              const mx = x1 + dx * t
              const my = y1 + dy * t
              return (
                <line
                  key={i}
                  x1={mx - nx}
                  y1={my - ny}
                  x2={mx + nx}
                  y2={my + ny}
                  stroke="#9c662d"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                />
              )
            })}
          </g>
        )
      })}
      {/* Snakes: curved tapered body + head + eyes */}
      {Object.entries(preset.snakes).map(([from, to], idx) => {
        const [x1, y1] = cellCenterPct(Number(from))
        const [x2, y2] = cellCenterPct(to)
        const dx = x2 - x1
        const dy = y2 - y1
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len
        const ny = dx / len
        const bend = (idx % 2 === 0 ? 1 : -1) * Math.min(8, Math.max(4, len * 0.16))
        const c1x = x1 + dx * 0.33 + nx * bend
        const c1y = y1 + dy * 0.33 + ny * bend
        const c2x = x1 + dx * 0.66 - nx * bend
        const c2y = y1 + dy * 0.66 - ny * bend
        const color = idx % 2 === 0 ? '#b63237' : '#2c6e49'
        const stripe = idx % 2 === 0 ? '#f0a6a8' : '#8ed0a9'
        const d = `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`
        return (
          <g key={`snake-${from}-${to}`} className="snl-svg-snake">
            <path d={d} fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2.3" strokeLinecap="round" />
            <path d={d} fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" />
            <path d={d} fill="none" stroke={stripe} strokeWidth="0.55" strokeDasharray="1.8 2.4" strokeLinecap="round" />
            <circle cx={x1} cy={y1} r="1.95" fill={color} stroke="#ffffff" strokeWidth="0.45" />
            <circle cx={x1 - 0.6} cy={y1 - 0.45} r="0.38" fill="#1b1f27" />
            <circle cx={x1 + 0.6} cy={y1 - 0.45} r="0.38" fill="#1b1f27" />
          </g>
        )
      })}
    </svg>
  )
}

/** The board drawn flat, for phones and for screens without 3D. */
export default function SnakesBoard({ game }: { game: GenericPublicState }) {
  const { presetId, positions } = game.data as { presetId: BoardPresetId; positions: Record<string, number> }
  const preset = BOARD_PRESETS[presetId]
  return (
    <Fit>
      <div className="snl-fallback-wrap">
        <div className="snl-fallback-grid" role="group" aria-label="Snakes and Ladders 10 by 10 board">
          {Array.from({ length: 100 }, (_, i) => {
            const fromBottom = 9 - Math.floor(i / 10)
            const col = i % 10
            const sq = fromBottom * 10 + (fromBottom % 2 === 0 ? col + 1 : 10 - col)
            return (
              <div key={sq} className={`snl-cell${preset.ladders[sq] ? ' ladder' : ''}${preset.snakes[sq] ? ' snake' : ''}${sq === 100 ? ' goal' : ''}`}>
                <small>{sq}</small>
                <div className="snl-tokens">
                  {game.players.filter((p) => (positions[p.id] ?? 1) === sq).map((p) => (
                    <i key={p.id} style={{ background: p.color }} title={p.name}>{p.name.slice(0, 1).toUpperCase()}</i>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <SnakesFallbackOverlay presetId={presetId} />
      </div>
    </Fit>
  )
}
