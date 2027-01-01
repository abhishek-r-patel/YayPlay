import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { GamePlayer } from './adapter'
import type { ReviewItem } from './wordReview'

const ROW_REM = 3.6
const COLUMN_REM = 13
const GAP_REM = 0.4
const TURN_PAGE_MS = 5000

export default function WordReviewPanel({
  players,
  review,
  more = false,
  onHostAction,
}: {
  players: GamePlayer[]
  review: ReviewItem[]
  /** Further words wait behind these, so confirming shows them instead of scoring. */
  more?: boolean
  /** Only the host screen passes this; other screens see the list without controls. */
  onHostAction?: (action: unknown) => void
}) {
  const list = useRef<HTMLUListElement>(null)
  const [fits, setFits] = useState({ columns: 1, rows: 6 })
  // The first word on show, not a page number, so a resize between pages cannot skip a word.
  const [first, setFirst] = useState(0)
  useLayoutEffect(() => {
    const el = list.current!
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const count = (space: number, size: number) => Math.max(1, Math.floor((space / rem + GAP_REM) / (size + GAP_REM)))
      setFits({ columns: count(el.clientWidth, COLUMN_REM), rows: count(el.clientHeight, ROW_REM) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const size = fits.columns * fits.rows
  const pages = Math.ceil(review.length / size)
  const page = Math.min(Math.floor(first / size), pages - 1)
  const watching = !onHostAction
  useEffect(() => {
    // Nobody can press a button on a screen that only watches, so it turns its own pages.
    if (!watching || pages < 2) return
    const timer = setInterval(() => setFirst((current) => ((Math.floor(current / size) + 1) % pages) * size), TURN_PAGE_MS)
    return () => clearInterval(timer)
  }, [watching, pages, size])

  return (
    <section className="word-review" aria-label="Words to check">
      <h3>Not on the list: {onHostAction ? 'do these count?' : 'the host is checking'}</h3>
      <ul ref={list} style={{ gridTemplateColumns: `repeat(${fits.columns}, minmax(0, 1fr))`, gridAutoRows: `${ROW_REM}rem` }}>
        {review.map((item, index) => index >= page * size && index < (page + 1) * size ? (
          <li key={`${item.playerId}-${item.word}`}>
            <span><strong>{item.word}</strong><small>{players.find((p) => p.id === item.playerId)?.name ?? 'Player'}</small></span>
            {onHostAction ? (
              <button
                type="button"
                className={`button ${item.accepted ? 'button-primary' : 'button-secondary'}`}
                aria-pressed={item.accepted}
                onClick={() => onHostAction({ type: 'judge', index, accepted: !item.accepted })}
              >
                {item.accepted ? 'Counts' : 'Accept'}
              </button>
            ) : <span>{item.accepted ? 'Counts' : 'Waiting'}</span>}
          </li>
        ) : null)}
      </ul>
      {pages > 1 && (
        <div className="word-review-pages">
          {onHostAction && <button type="button" className="button button-secondary" disabled={page === 0} onClick={() => setFirst((page - 1) * size)}>Back</button>}
          <span role="status">Page {page + 1} of {pages}</span>
          {onHostAction && <button type="button" className="button button-secondary" disabled={page === pages - 1} onClick={() => setFirst((page + 1) * size)}>More words</button>}
        </div>
      )}
      {onHostAction && (
        <button type="button" className="button button-primary" onClick={() => onHostAction({ type: 'confirm' })}>
          {more ? 'Check more words' : 'Score the round'}
        </button>
      )}
    </section>
  )
}
