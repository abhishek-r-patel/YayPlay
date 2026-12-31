import type { GamePlayer } from '../../games/adapter'

export function turnNeighbors(
  players: GamePlayer[],
  currentIndex: number,
  direction: 1 | -1 = 1,
  skipIds: string[] = [],
): { prev: GamePlayer | null; current: GamePlayer | null; next: GamePlayer | null } {
  const n = players.length
  if (n === 0 || currentIndex < 0 || currentIndex >= n) {
    return { prev: null, current: null, next: null }
  }
  const current = players[currentIndex] ?? null
  if (n === 1) return { prev: null, current, next: null }
  const skip = new Set(skipIds)
  let prev: GamePlayer | null = null
  let next: GamePlayer | null = null
  for (let step = 1; step < n; step++) {
    const candidate = players[(currentIndex - direction * step + n * step) % n]
    if (candidate && !skip.has(candidate.id)) {
      prev = candidate
      break
    }
  }
  for (let step = 1; step < n; step++) {
    const candidate = players[(currentIndex + direction * step + n * step) % n]
    if (candidate && !skip.has(candidate.id)) {
      next = candidate
      break
    }
  }
  return { prev, current, next }
}

export function TurnStrip({
  players,
  currentIndex,
  direction = 1,
  lastAction,
  finished = false,
  skipIds,
}: {
  players: GamePlayer[]
  currentIndex: number
  direction?: 1 | -1
  lastAction?: string | null
  finished?: boolean
  skipIds?: string[]
}) {
  if (finished || players.length === 0) return null
  const { prev, current, next } = turnNeighbors(players, currentIndex, direction, skipIds)
  if (!current) return null

  return (
    <div className="yp-turn-strip" role="status" aria-label="Turn order">
      <div className="yp-turn-slot is-prev">
        <span className="yp-turn-label">Previous</span>
        <strong>{prev?.name ?? '—'}</strong>
        {lastAction ? <small>{lastAction}</small> : null}
      </div>
      <div className="yp-turn-arrow" aria-hidden="true">{direction === -1 ? '←' : '→'}</div>
      <div className="yp-turn-slot is-current">
        <span className="yp-turn-label">Current turn</span>
        <strong>{current.name}</strong>
      </div>
      <div className="yp-turn-arrow" aria-hidden="true">{direction === -1 ? '←' : '→'}</div>
      <div className="yp-turn-slot is-next">
        <span className="yp-turn-label">Next up</span>
        <strong>{next?.name ?? '—'}</strong>
      </div>
    </div>
  )
}
