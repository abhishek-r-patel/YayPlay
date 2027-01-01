import type { PointerEvent } from 'react'
import type { GenericPublicState } from '../adapter'
import { useFrameIndex } from '../useFrameIndex'
import type { BlobStage } from './logic'
import { BLOB_RADIUS, SAMPLE_MS, type Point } from './physics'

export type BumperData = {
  stage: BlobStage
  round: number
  rounds: number
  turn: number
  shot: number
  radius: number
  nextRadius: number
  blobs: (Point & { id: string; out: boolean; score: number })[]
  readyIds: string[]
  paths: number[][]
  remainingMs: number
  notice: string
}

const VIEW = 56

export default function ArenaView({
  game,
  aim,
  onAim,
  targetId,
}: {
  game: GenericPublicState
  aim?: { from: Point; angle: number; power: number }
  onAim?: (angle: number) => void
  targetId?: string | null
}) {
  const data = game.data as BumperData
  const length = Math.max(0, ...data.paths.map((path) => path.length / 2))
  const frame = useFrameIndex(data.shot, length, SAMPLE_MS)

  const point = (event: PointerEvent<SVGSVGElement>) => {
    if (!aim || !onAim) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * VIEW * 2 - VIEW
    const y = ((event.clientY - box.top) / box.height) * VIEW * 2 - VIEW
    const degrees = (Math.atan2(y - aim.from.y, x - aim.from.x) * 180) / Math.PI
    onAim((Math.round(degrees) + 360) % 360)
  }

  return (
    <svg
      className={`blob-arena${onAim ? ' aimable' : ''}`}
      viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`}
      role="img"
      aria-label="Bumper Blobs platform"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        point(event)
      }}
      onPointerMove={(event) => {
        if (event.buttons) point(event)
      }}
    >
      <circle className="blob-platform" r={data.radius} />
      {data.stage === 'aim' ? <circle className="blob-next-edge" r={data.nextRadius} /> : null}
      {aim ? (
        <line
          className="blob-aim"
          x1={aim.from.x}
          y1={aim.from.y}
          x2={aim.from.x + Math.cos((aim.angle * Math.PI) / 180) * (6 + aim.power * 0.25)}
          y2={aim.from.y + Math.sin((aim.angle * Math.PI) / 180) * (6 + aim.power * 0.25)}
        />
      ) : null}
      {data.blobs.map((blob, i) => {
        const path = data.paths[i] ?? []
        const moving = frame < path.length / 2
        if (blob.out && !moving) return null
        const x = moving ? path[frame * 2]! / 10 : blob.x
        const y = moving ? path[frame * 2 + 1]! / 10 : blob.y
        return (
          <g key={blob.id} transform={`translate(${x} ${y})`}>
            <circle className={`blob${blob.id === targetId ? ' targeted' : ''}`} r={BLOB_RADIUS} fill={game.players[i]!.color} />
            <text className="blob-label">{game.players[i]!.name.slice(0, 2)}</text>
          </g>
        )
      })}
    </svg>
  )
}
