import { COURSE_HEIGHT, COURSE_WIDTH, type Course, type Point, type Rect } from './courses'

export const BALL_RADIUS = 2
export const CUP_RADIUS = 3.5
/** Time between two points of a recorded path. */
export const SAMPLE_MS = 50

const STEP_SECONDS = 1 / 120
const STEPS_PER_SAMPLE = 6
const MAX_STEPS = 120 * 10
const FRICTION = 60
const SAND_FRICTION = 260
const MAX_SPEED = 165
const CUP_SPEED = 75
const WALL_BOUNCE = 0.8
const BUMPER_KICK = 1.15

export type ShotResult = {
  /** Where the ball rests. After a water shot this is where it was hit from. */
  end: Point
  path: Point[]
  holed: boolean
  water: boolean
}

const inside = (p: Point, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
const rounded = (p: Point): Point => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })

/** Angle is in degrees, clockwise from "right". Power is 1 to 100. */
export function simulateShot(course: Course, from: Point, angle: number, power: number): ShotResult {
  const radians = (angle * Math.PI) / 180
  // Square root makes the distance rolled roughly proportional to power.
  const speed = MAX_SPEED * Math.sqrt(power / 100)
  let x = from.x
  let y = from.y
  let vx = Math.cos(radians) * speed
  let vy = Math.sin(radians) * speed
  const path: Point[] = [rounded(from)]

  const bounce = (nx: number, ny: number, keep: number) => {
    const dot = vx * nx + vy * ny
    if (dot >= 0) return
    vx = (vx - 2 * dot * nx) * keep
    vy = (vy - 2 * dot * ny) * keep
  }

  for (let step = 1; step <= MAX_STEPS; step++) {
    x += vx * STEP_SECONDS
    y += vy * STEP_SECONDS

    if (x < BALL_RADIUS) { x = BALL_RADIUS; bounce(1, 0, WALL_BOUNCE) }
    if (x > COURSE_WIDTH - BALL_RADIUS) { x = COURSE_WIDTH - BALL_RADIUS; bounce(-1, 0, WALL_BOUNCE) }
    if (y < BALL_RADIUS) { y = BALL_RADIUS; bounce(0, 1, WALL_BOUNCE) }
    if (y > COURSE_HEIGHT - BALL_RADIUS) { y = COURSE_HEIGHT - BALL_RADIUS; bounce(0, -1, WALL_BOUNCE) }

    for (const wall of course.walls) {
      const dx = x - Math.max(wall.x, Math.min(x, wall.x + wall.w))
      const dy = y - Math.max(wall.y, Math.min(y, wall.y + wall.h))
      const distance = Math.hypot(dx, dy)
      if (distance === 0 || distance >= BALL_RADIUS) continue
      const nx = dx / distance
      const ny = dy / distance
      x += nx * (BALL_RADIUS - distance)
      y += ny * (BALL_RADIUS - distance)
      bounce(nx, ny, WALL_BOUNCE)
    }

    for (const post of course.bumpers) {
      const distance = Math.hypot(x - post.x, y - post.y)
      const reach = BALL_RADIUS + post.r
      if (distance === 0 || distance >= reach) continue
      const nx = (x - post.x) / distance
      const ny = (y - post.y) / distance
      x = post.x + nx * reach
      y = post.y + ny * reach
      bounce(nx, ny, BUMPER_KICK)
    }

    const position = { x, y }
    if (course.water.some((pool) => inside(position, pool))) {
      path.push(rounded(position))
      return { end: { ...from }, path, holed: false, water: true }
    }

    let current = Math.hypot(vx, vy)
    if (current > MAX_SPEED) {
      vx *= MAX_SPEED / current
      vy *= MAX_SPEED / current
      current = MAX_SPEED
    }
    if (current <= CUP_SPEED && Math.hypot(x - course.cup.x, y - course.cup.y) <= CUP_RADIUS) {
      path.push(rounded(course.cup))
      return { end: { ...course.cup }, path, holed: true, water: false }
    }

    const drag = course.sand.some((patch) => inside(position, patch)) ? SAND_FRICTION : FRICTION
    const next = current - drag * STEP_SECONDS
    if (next <= 0) break
    vx *= next / current
    vy *= next / current
    if (step % STEPS_PER_SAMPLE === 0) path.push(rounded(position))
  }

  path.push(rounded({ x, y }))
  return { end: rounded({ x, y }), path, holed: false, water: false }
}
