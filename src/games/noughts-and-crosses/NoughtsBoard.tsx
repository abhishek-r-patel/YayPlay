import { Fit } from '../layout'
import type { Cell } from './logic'

/** The flat grid. With onPick the empty squares are buttons. */
export default function NoughtsBoard({ board, winningLine, onPick, canPick = false }: {
  board: Cell[]
  winningLine: number[] | null
  onPick?: (cell: number) => void
  canPick?: boolean
}) {
  return (
    <Fit>
      <div className="ttt-grid" role="group" aria-label={onPick ? 'Pick a square' : 'Noughts and Crosses 3 by 3 board'}>
        {board.map((cell, i) => {
          const className = `ttt-cell${cell ? ` mark-${cell}` : ''}${winningLine?.includes(i) ? ' win' : ''}`
          return onPick ? (
            <button key={i} type="button" className={className} disabled={!canPick || cell !== null}
              aria-label={`Row ${Math.floor(i / 3) + 1}, Column ${(i % 3) + 1}${cell ? `: ${cell}` : ': empty'}`}
              onClick={() => onPick(i)}>{cell ?? ''}</button>
          ) : <div key={i} className={className}>{cell ?? ''}</div>
        })}
      </div>
    </Fit>
  )
}
