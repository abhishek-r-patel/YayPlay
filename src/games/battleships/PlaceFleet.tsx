import { useState } from 'react'
import { fleetCells, randomPlacements, shipCells } from './logic'
import type { ShipPlacement } from './logic'

export default function PlaceFleet({
  gridSize,
  shipSizes,
  disabled,
  onAction,
}: {
  gridSize: number
  shipSizes: number[]
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const [ships, setShips] = useState<ShipPlacement[]>([])
  const [horizontal, setHorizontal] = useState(true)
  const taken = new Set(ships.flatMap((ship, index) => shipCells(shipSizes[index]!, ship) ?? []))
  const nextSize = shipSizes[ships.length]

  const place = (r: number, c: number) => {
    if (nextSize === undefined) return
    const ship = { r, c, horizontal }
    if (fleetCells(shipSizes.slice(0, ships.length + 1), [...ships, ship])) setShips([...ships, ship])
  }

  return (
    <div className="bs-placing">
      <p role="status">
        {nextSize === undefined
          ? 'Fleet ready. Lock it in, or start again.'
          : `Tap a square for your ${nextSize}-square ship (${ships.length + 1} of ${shipSizes.length}).`}
      </p>
      <div className="bs-target-grid" style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}>
        {Array.from({ length: gridSize * gridSize }, (_, i) => {
          const r = Math.floor(i / gridSize)
          const c = i % gridSize
          const ship = taken.has(`${r},${c}`)
          return (
            <button
              key={i}
              type="button"
              className={`bs-cell${ship ? ' ship' : ''}`}
              disabled={disabled || ship || nextSize === undefined}
              aria-label={`Place at row ${r + 1} column ${c + 1}${ship ? ', ship' : ''}`}
              onClick={() => place(r, c)}
            />
          )
        })}
      </div>
      <div className="bs-place-actions">
        <button type="button" className="button button-secondary" aria-pressed={!horizontal}
          onClick={() => setHorizontal(!horizontal)}>
          Direction: {horizontal ? 'across' : 'down'}
        </button>
        <button type="button" className="button button-secondary" onClick={() => setShips(randomPlacements(shipSizes))}>
          Place randomly
        </button>
        <button type="button" className="button button-secondary" disabled={ships.length === 0} onClick={() => setShips([])}>
          Clear
        </button>
        <button type="button" className="button button-primary" disabled={disabled || nextSize !== undefined}
          onClick={() => onAction({ type: 'place', ships })}>
          Lock in fleet
        </button>
      </div>
    </div>
  )
}
