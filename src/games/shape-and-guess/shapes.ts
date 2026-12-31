/** A sculpture is a list of shapes on a small grid, at most one shape per cell. */
export const GRID = 8
export const MAX_SHAPES = 40
export const KINDS = ['cube', 'ball', 'cylinder', 'cone', 'pyramid', 'ring', 'plate'] as const
export const SIZES = ['small', 'medium', 'big'] as const
export const COLOURS = [
  ['red', '#e5383b'],
  ['orange', '#ef8a17'],
  ['yellow', '#f6c945'],
  ['green', '#2a9d55'],
  ['blue', '#2f6fe4'],
  ['purple', '#8e4fd0'],
  ['brown', '#7a4a21'],
  ['white', '#f5f2eb'],
] as const

/** y is the height: 0 sits on the table. z grows towards the front. */
export type Shape = { kind: number; x: number; y: number; z: number; size: number; color: number }

const FIELDS = ['kind', 'x', 'y', 'z', 'size', 'color'] as const
const LIMITS = [KINDS.length, GRID, GRID, GRID, SIZES.length, COLOURS.length]

export const packShapes = (shapes: Shape[]): string =>
  btoa(String.fromCharCode(...shapes.flatMap((shape) => FIELDS.map((field) => shape[field]))))

/** Returns null unless the text is a valid sculpture. */
export function unpackShapes(text: unknown): Shape[] | null {
  if (typeof text !== 'string' || text.length > MAX_SHAPES * FIELDS.length * 2) return null
  let bytes: string
  try {
    bytes = atob(text)
  } catch {
    return null
  }
  const count = bytes.length / FIELDS.length
  if (!Number.isInteger(count) || count > MAX_SHAPES) return null
  const shapes: Shape[] = []
  const cells = new Set<number>()
  for (let i = 0; i < count; i++) {
    const values = FIELDS.map((_, f) => bytes.charCodeAt(i * FIELDS.length + f))
    if (values.some((value, f) => value >= LIMITS[f]!)) return null
    const [kind, x, y, z, size, color] = values as [number, number, number, number, number, number]
    cells.add((y * GRID + z) * GRID + x)
    shapes.push({ kind, x, y, z, size, color })
  }
  return cells.size === count ? shapes : null
}

export const shapeAt = (shapes: Shape[], x: number, y: number, z: number): Shape | undefined =>
  shapes.find((shape) => shape.x === x && shape.y === y && shape.z === z)

/** Puts a shape in its cell, replacing what was there. Returns the same list when it is full. */
export function place(shapes: Shape[], shape: Shape): Shape[] {
  const others = shapes.filter((other) => other !== shapeAt(shapes, shape.x, shape.y, shape.z))
  return others.length >= MAX_SHAPES ? shapes : [...others, shape]
}
