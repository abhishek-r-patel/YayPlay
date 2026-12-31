import { useEffect, useState, type PointerEvent } from 'react'
import type { GenericPublicState } from '../adapter'
import { COURSES, COURSE_HEIGHT, COURSE_WIDTH, type Point } from './courses'
import type { GolfStage } from './logic'
import { BALL_RADIUS, CUP_RADIUS, SAMPLE_MS } from './physics'

export type GolfData = {
  stage: GolfStage
  hole: number
  holeCount: number
  current: number
  shot: number
  golfers: { id: string; ball: Point; holed: boolean; card: number[] }[]
  moverId: string | null
  path: Point[]
  remainingMs: number
  notice: string
}

/** Where the rolling ball is now; null once it has stopped. */
function useRollingBall(shot: number, path: Point[]): Point | null {
  const [frame, setFrame] = useState({ shot: -1, index: 0 })
  const length = path.length
  useEffect(() => {
    if (length === 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setFrame({ shot, index: length })
      return
    }
    const start = Date.now()
    const timer = window.setInterval(() => {
      const index = Math.floor((Date.now() - start) / SAMPLE_MS)
      setFrame({ shot, index })
      if (index >= length) window.clearInterval(timer)
    }, SAMPLE_MS)
    return () => window.clearInterval(timer)
  }, [shot, length])
  return path[frame.shot === shot ? frame.index : 0] ?? null
}

export default function CourseView({
  game,
  aim,
  onAim,
}: {
  game: GenericPublicState
  aim?: { from: Point; angle: number; power: number }
  onAim?: (angle: number) => void
}) {
  const data = game.data as GolfData
  const course = COURSES[data.hole]!
  const rolling = useRollingBall(data.shot, data.path)

  const point = (event: PointerEvent<SVGSVGElement>) => {
    if (!aim || !onAim) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * COURSE_WIDTH
    const y = ((event.clientY - box.top) / box.height) * COURSE_HEIGHT
    const degrees = (Math.atan2(y - aim.from.y, x - aim.from.x) * 180) / Math.PI
    onAim((Math.round(degrees) + 360) % 360)
  }

  return (
    <svg
      className={`golf-course${onAim ? ' aimable' : ''}`}
      viewBox={`0 0 ${COURSE_WIDTH} ${COURSE_HEIGHT}`}
      role="img"
      aria-label={`Hole ${data.hole + 1}, ${course.name}`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        point(event)
      }}
      onPointerMove={(event) => {
        if (event.buttons) point(event)
      }}
    >
      <rect className="golf-grass" width={COURSE_WIDTH} height={COURSE_HEIGHT} />
      {course.sand.map((r, i) => <rect key={i} className="golf-sand" x={r.x} y={r.y} width={r.w} height={r.h} />)}
      {course.water.map((r, i) => <rect key={i} className="golf-water" x={r.x} y={r.y} width={r.w} height={r.h} />)}
      {course.walls.map((r, i) => <rect key={i} className="golf-wall" x={r.x} y={r.y} width={r.w} height={r.h} />)}
      {course.bumpers.map((b, i) => <circle key={i} className="golf-bumper" cx={b.x} cy={b.y} r={b.r} />)}
      <circle className="golf-cup" cx={course.cup.x} cy={course.cup.y} r={CUP_RADIUS} />
      <path className="golf-flag" d={`M${course.cup.x} ${course.cup.y} v-12 l8 3 l-8 3`} />
      {aim ? (
        <line
          className="golf-aim"
          x1={aim.from.x}
          y1={aim.from.y}
          x2={aim.from.x + Math.cos((aim.angle * Math.PI) / 180) * (8 + aim.power * 0.4)}
          y2={aim.from.y + Math.sin((aim.angle * Math.PI) / 180) * (8 + aim.power * 0.4)}
        />
      ) : null}
      {data.golfers
        .map((golfer, index) => ({ golfer, index }))
        // Drawn last so the golfer's ball sits on top of others at the same spot.
        .sort((a, b) => Number(a.index === data.current) - Number(b.index === data.current))
        .map(({ golfer, index }) => {
          const moving = golfer.id === data.moverId ? rolling : null
          if (golfer.holed && !moving) return null
          const ball = moving ?? golfer.ball
          return (
            <g key={golfer.id} transform={`translate(${ball.x} ${ball.y})`}>
              <circle className={`golf-ball${index === data.current ? ' active' : ''}`} r={BALL_RADIUS} fill={game.players[index]!.color} />
              <text className="golf-label" y={-BALL_RADIUS - 1}>{game.players[index]!.name.slice(0, 2)}</text>
            </g>
          )
        })}
    </svg>
  )
}
