import { Fit } from '../layout'
import { COLS, ROWS } from './logic'
import type { Disc } from './logic'

/** The flat rack. With onDrop each column is one tall button. */
export default function FourBoard({ board, winningCells, onDrop, canDrop = false }: {
  board: Disc[]
  winningCells: number[] | null
  onDrop?: (col: number) => void
  canDrop?: boolean
}) {
  return (
    <Fit ratio={COLS / ROWS}>
      <div className="c4-fallback-board" role="group" aria-label={onDrop ? 'Drop a disc' : 'Four in a Row 7 by 6 board'}>
        {Array.from({ length: COLS }, (_, col) => {
          const full = board[col] !== null
          const cells = Array.from({ length: ROWS }, (_, row) => {
            const index = row * COLS + col
            const cell = board[index]
            return <i key={row} className={`c4-cell${cell === null || cell === undefined ? '' : ` disc-${cell}`}${winningCells?.includes(index) ? ' win' : ''}`} />
          })
          return onDrop ? (
            <button key={col} type="button" className="c4-column" disabled={!canDrop || full}
              aria-label={`Drop in column ${col + 1}${full ? ' (full)' : ''}`} onClick={() => onDrop(col)}>{cells}</button>
          ) : <div key={col} className="c4-column">{cells}</div>
        })}
      </div>
    </Fit>
  )
}
