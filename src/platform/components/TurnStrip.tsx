import type { GamePlayer } from '../../games/adapter'

export function turnNeighbors(
  players: GamePlayer[],
  currentIndex: number,
  direction: 1 | -1 = 1,
): { prev: GamePlayer | null; current: GamePlayer | null; next: GamePlayer | null } {
  const n = players.length
  if (n === 0 || currentIndex < 0 || currentIndex >= n) {
    return { prev: null, current: null, next: null }
  }
  const current = players[currentIndex] ?? null
  if (n === 1) return { prev: null, current, next: null }
  const prevIdx = (currentIndex - direction + n) % n
  const nextIdx = (currentIndex + direction + n) % n
  return {
    prev: players[prevIdx] ?? null,
    current,
    next: players[nextIdx] ?? null,
  }
}

export function TurnStrip({
  players,
  currentIndex,
  direction = 1,
  lastAction,
  finished = false,
}: {
  players: GamePlayer[]
  currentIndex: number
  direction?: 1 | -1
  lastAction?: string | null
  finished?: boolean
}) {
  if (finished || players.length === 0) return null
  const { prev, current, next } = turnNeighbors(players, currentIndex, direction)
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
