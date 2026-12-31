import { isRecord } from './adapter'

export const REVIEW_MS = 60_000

/** An unlisted answer that scores only if the host accepts it. */
export type ReviewItem = { playerId: string; word: string; accepted: boolean }

export type ReviewAction = { type: 'confirm' } | { type: 'judge'; index: number; accepted: boolean }

export function parseReviewAction(action: unknown, items: number): ReviewAction | null {
  if (!isRecord(action)) return null
  if (action.type === 'confirm') return { type: 'confirm' }
  const { index, accepted } = action
  if (action.type !== 'judge' || typeof accepted !== 'boolean' ||
      typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= items) return null
  return { type: 'judge', index, accepted }
}

export function judge(review: ReviewItem[], action: { index: number; accepted: boolean }): ReviewItem[] {
  return review.map((item, index) => (index === action.index ? { ...item, accepted: action.accepted } : item))
}
