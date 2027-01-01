import type { GenericPublicState } from '../adapter'
import { Fit } from '../layout'
import { SAFE_RING_INDICES, SEAT_COLORS, SEAT_SHAPES } from './logic'
import { OUTER_PATH, tokenCell } from './track'

const YARD_CORNERS: Array<[number, number]> = [[0, 0], [0, 9], [9, 9], [9, 0]]
const HOME_TRIANGLES = ['6,6 6,9 7.5,7.5', '6,6 9,6 7.5,7.5', '9,6 9,9 7.5,7.5', '6,9 9,9 7.5,7.5']

/** The Ludo board drawn flat, for phones and for screens without 3D. */
export default function LudoBoard({ game }: { game: GenericPublicState }) {
  const tokens = game.data.tokens as Record<string, number[]>
  const pieces = game.players.flatMap((player, seat) => (tokens[player.id] ?? []).map((progress, index) => {
    const [row, col] = tokenCell(seat, index, progress)
    // Waiting tokens sit in the middle of their white yard, between squares.
    const nudge = progress === -1 ? 0.5 : 0
    return { key: `${player.id}-${index}`, seat: seat % 4, row: row - nudge, col: col - nudge }
  }))
  return (
    <Fit>
      <svg className="ludo-flat" viewBox="0 0 15 15" role="img" aria-label="Ludo board seen from above">
        <rect width="15" height="15" fill="#faf6ee" />
        {YARD_CORNERS.map(([row, col], seat) => (
          <g key={seat}>
            <rect x={col} y={row} width="6" height="6" fill={SEAT_COLORS[seat]} />
            <rect x={col + 1} y={row + 1} width="4" height="4" rx=".4" fill="#faf6ee" />
          </g>
        ))}
        {OUTER_PATH.map(([row, col], ring) => {
          const start = ring % 13 === 0
          return (
            <g key={ring}>
              <rect x={col} y={row} width="1" height="1" fill={start ? SEAT_COLORS[ring / 13] : '#faf6ee'} stroke="#6b6254" strokeWidth=".04" />
              {SAFE_RING_INDICES.has(ring)
                ? <text x={col + 0.5} y={row + 0.78} className="ludo-star" fill={start ? '#fff' : '#8f6820'}>★</text> : null}
            </g>
          )
        })}
        {SEAT_COLORS.map((color, seat) => [51, 52, 53, 54, 55].map((progress) => {
          const [row, col] = tokenCell(seat, 0, progress)
          return <rect key={`${seat}-${progress}`} x={col} y={row} width="1" height="1" fill={color} stroke="#6b6254" strokeWidth=".04" />
        }))}
        {HOME_TRIANGLES.map((points, seat) => <polygon key={seat} points={points} fill={SEAT_COLORS[seat]} stroke="#faf6ee" strokeWidth=".06" />)}
        {pieces.map(({ key, seat, row, col }, i) => {
          // Tokens sharing a square sit side by side so each can be counted.
          const here = pieces.filter((other) => other.row === row && other.col === col)
          const slot = here.indexOf(pieces[i]!)
          const shift = here.length > 1 ? 0.2 : 0
          const x = col + 0.5 + (slot % 2 ? shift : -shift)
          const y = row + 0.5 + (slot > 1 ? shift : -shift)
          return (
            <g key={key} className="ludo-piece" style={{ transform: `translate(${x}px, ${y}px)` }}>
              <circle r={here.length > 1 ? 0.32 : 0.42} fill={SEAT_COLORS[seat]} stroke="#1b1f27" strokeWidth=".09" />
              <text className="ludo-mark" y=".16">{SEAT_SHAPES[seat]}</text>
            </g>
          )
        })}
      </svg>
    </Fit>
  )
}
