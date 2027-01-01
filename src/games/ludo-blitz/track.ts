import { HOME_PROGRESS, RING_LENGTH, ringIndexFor } from './logic'

/** The shared outer track as [row, column] on a 15 by 15 board. */
export const OUTER_PATH: Array<[number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
]

const YARDS: Array<[number, number]> = [[2, 2], [2, 11], [11, 11], [11, 2]]
const HOMES: Array<[number, number]> = [[7, 6.4], [6.4, 7], [7, 7.6], [7.6, 7]]

/** Where a token stands, as [row, column]. */
export function tokenCell(playerIdx: number, tokenIdx: number, progress: number): [number, number] {
  const seat = playerIdx % 4
  if (progress === -1) {
    const [row, col] = YARDS[seat]!
    return [row + (tokenIdx >= 2 ? 2 : 0), col + (tokenIdx % 2 === 1 ? 2 : 0)]
  }
  if (progress === HOME_PROGRESS) return HOMES[seat]!
  const ring = ringIndexFor(playerIdx, progress)
  if (ring !== null) return OUTER_PATH[ring % RING_LENGTH]!
  const step = progress - 50 // 1..5 along the home column
  return ([[7, step], [step, 7], [7, 14 - step], [14 - step, 7]] as Array<[number, number]>)[seat]!
}
