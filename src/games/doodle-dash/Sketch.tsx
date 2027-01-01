import { COLOURS, GRID_HEIGHT, GRID_WIDTH, WIDTHS, type Stroke } from './drawing'

const path = (points: number[]): string =>
  // A single point is repeated so a tap still shows as a dot.
  (points.length === 2 ? [...points, ...points] : points).join(' ')

export default function Sketch({ strokes }: { strokes: Stroke[] }) {
  return (
    <svg className="doodle-sketch" viewBox={`0 0 ${GRID_WIDTH} ${GRID_HEIGHT}`} role="img" aria-label="The drawing">
      {strokes.map((stroke, i) => (
        <polyline
          key={i}
          points={path(stroke.points)}
          fill="none"
          stroke={COLOURS[stroke.color]![1]}
          strokeWidth={WIDTHS[stroke.width]![1]}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}
