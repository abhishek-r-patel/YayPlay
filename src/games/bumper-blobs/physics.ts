export type Point = { x: number; y: number }

export const BLOB_RADIUS = 4
export const MAX_SPEED = 85
/** Time between two points of a recorded path. Kept coarse so messages stay small. */
export const SAMPLE_MS = 100

const STEP_SECONDS = 1 / 120
const STEPS_PER_SAMPLE = 12
const MAX_STEPS = 120 * 4
const FRICTION = 60

export type LaunchResult = {
  end: Point[]
  /** One flat list per blob: x, y, x, y… in tenths of a unit. */
  paths: number[][]
  fell: boolean[]
}

/**
 * Moves all blobs together on a round platform centred on (0, 0).
 * A blob falls when its centre leaves the platform. Blobs marked `out` are ignored.
 */
export function simulateLaunch(start: Point[], velocities: Point[], out: boolean[], radius: number): LaunchResult {
  const blobs = start.map((p, i) => ({ x: p.x, y: p.y, vx: velocities[i]!.x, vy: velocities[i]!.y, gone: out[i]! }))
  const fell = start.map(() => false)
  const paths: number[][] = start.map(() => [])
  const record = (i: number) => paths[i]!.push(Math.round(blobs[i]!.x * 10), Math.round(blobs[i]!.y * 10))
  blobs.forEach((blob, i) => { if (!blob.gone) record(i) })

  for (let step = 1; step <= MAX_STEPS; step++) {
    let moving = false
    for (const blob of blobs) {
      if (blob.gone) continue
      blob.x += blob.vx * STEP_SECONDS
      blob.y += blob.vy * STEP_SECONDS
      const speed = Math.hypot(blob.vx, blob.vy)
      const next = Math.max(0, speed - FRICTION * STEP_SECONDS)
      const scale = speed === 0 ? 0 : next / speed
      blob.vx *= scale
      blob.vy *= scale
      if (next > 0) moving = true
    }

    for (let i = 0; i < blobs.length; i++) {
      for (let j = i + 1; j < blobs.length; j++) {
        const a = blobs[i]!
        const b = blobs[j]!
        if (a.gone || b.gone) continue
        const distance = Math.hypot(b.x - a.x, b.y - a.y)
        if (distance === 0 || distance >= BLOB_RADIUS * 2) continue
        const nx = (b.x - a.x) / distance
        const ny = (b.y - a.y) / distance
        const push = (BLOB_RADIUS * 2 - distance) / 2
        a.x -= nx * push
        a.y -= ny * push
        b.x += nx * push
        b.y += ny * push
        // Equal weights: swap the speed along the line between the centres.
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
        if (closing <= 0) continue
        a.vx -= closing * nx
        a.vy -= closing * ny
        b.vx += closing * nx
        b.vy += closing * ny
        moving = true
      }
    }

    blobs.forEach((blob, i) => {
      if (blob.gone || Math.hypot(blob.x, blob.y) <= radius) return
      blob.gone = true
      fell[i] = true
      record(i)
    })

    if (step % STEPS_PER_SAMPLE === 0) blobs.forEach((blob, i) => { if (!blob.gone) record(i) })
    if (!moving) break
  }

  blobs.forEach((blob, i) => { if (!blob.gone) record(i) })
  return {
    end: blobs.map((blob) => ({ x: Math.round(blob.x * 10) / 10, y: Math.round(blob.y * 10) / 10 })),
    paths,
    fell,
  }
}
