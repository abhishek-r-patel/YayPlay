/** The drawing is a small grid so the whole picture fits in one realtime message (8 KiB). */
export const GRID_WIDTH = 256
export const GRID_HEIGHT = 192
export const COLOURS = [
  ['black', '#1f1b16'],
  ['red', '#d7263d'],
  ['blue', '#1d5fd1'],
  ['green', '#1f8a4c'],
  ['orange', '#ef8a17'],
  ['brown', '#7a4a21'],
] as const
export const WIDTHS = [
  ['thin', 2],
  ['medium', 5],
  ['thick', 11],
] as const
/** Every point costs 1 ink and every stroke 4, which bounds the message size. */
export const MAX_INK = 1500
export const STROKE_COST = 4

/** points is flat: x, y, x, y… */
export type Stroke = { id: number; color: number; width: number; points: number[] }
export type DrawOp =
  | { op: 'line'; id: number; color: number; width: number; points: string }
  | { op: 'undo' }
  | { op: 'clear' }

export function encodePoints(points: number[]): string {
  return btoa(String.fromCharCode(...points))
}

/** Returns null unless the text is whole points inside the grid. */
export function decodePoints(text: unknown): number[] | null {
  if (typeof text !== 'string' || text.length > 4400) return null
  let bytes: string
  try {
    bytes = atob(text)
  } catch {
    return null
  }
  if (bytes.length % 2 !== 0) return null
  const points = Array.from(bytes, (char) => char.charCodeAt(0))
  return points.every((value, i) => i % 2 === 0 || value < GRID_HEIGHT) ? points : null
}

export const inkUsed = (strokes: Stroke[]): number =>
  strokes.reduce((sum, stroke) => sum + STROKE_COST + stroke.points.length / 2, 0)

const isIndex = (value: unknown, length: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < length

/** Used by both the host and the artist's phone so they trim at the same point. */
export function applyOps(strokes: Stroke[], ops: unknown[]): Stroke[] {
  let next = strokes
  for (const raw of ops) {
    const op = raw as DrawOp | null
    if (op?.op === 'clear') next = []
    else if (op?.op === 'undo') next = next.slice(0, -1)
    else if (op?.op === 'line') {
      const points = decodePoints(op.points)
      if (!points?.length || !Number.isSafeInteger(op.id) || !isIndex(op.color, COLOURS.length) || !isIndex(op.width, WIDTHS.length)) continue
      const last = next[next.length - 1]
      const continues = last?.id === op.id
      const room = MAX_INK - inkUsed(next) - (continues ? 0 : STROKE_COST)
      if (room <= 0) continue
      const added = points.slice(0, room * 2)
      next = continues
        ? [...next.slice(0, -1), { ...last!, points: [...last!.points, ...added] }]
        : [...next, { id: op.id, color: op.color, width: op.width, points: added }]
    }
  }
  return next
}

/** Compact form sent to every screen: [colour, width, points]. */
export type PackedStroke = [number, number, string]

export const packStrokes = (strokes: Stroke[]): PackedStroke[] =>
  strokes.map((stroke) => [stroke.color, stroke.width, encodePoints(stroke.points)])

export const unpackStrokes = (packed: PackedStroke[]): Stroke[] =>
  packed.map(([color, width, points], i) => ({ id: -1 - i, color, width, points: decodePoints(points) ?? [] }))
