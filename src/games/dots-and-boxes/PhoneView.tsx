import type { GenericPublicState } from '../adapter'

export default function DotsAndBoxesPhoneView({
  game,
  playerId,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as {
    size: number
    hEdges: Record<string, string>
    vEdges: Record<string, string>
    boxes: Record<string, string>
    scores: Record<string, number>
    current: number
    notice: string | null
  }
  const active = game.players[data.current]
  const isTurn = game.phase === 'playing' && active?.id === playerId && !disabled
  const colorOf = (id: string | undefined) => game.players.find((p) => p.id === id)?.color ?? '#94a3b8'
  const initialOf = (id: string | undefined) => (game.players.find((p) => p.id === id)?.name ?? '?').slice(0, 1).toUpperCase()
  const cols = `repeat(${data.size}, 14px 44px) 14px`
  const rows = `repeat(${data.size}, 14px 44px) 14px`

  return (
    <section className="generic-game-phone" aria-label="Dots and Boxes controller">
      <div className="generic-phone-header">
        <h2>Dots and Boxes</h2>
        <p>
          {game.phase === 'finished'
            ? game.winnerId === playerId ? 'You win!' : game.winnerId === null ? 'Draw!' : 'Match finished'
            : isTurn ? 'Your turn — tap any open line!' : `Waiting for ${active?.name ?? 'player'}…`}
        </p>
      </div>
      <div className="dab-board-wrap compact">
        <div className="dab-grid" style={{ gridTemplateColumns: cols, gridTemplateRows: rows }}>
          {Array.from({ length: data.size * 2 + 1 }, (_, gr) =>
            Array.from({ length: data.size * 2 + 1 }, (_, gc) => {
              const r = Math.floor(gr / 2)
              const c = Math.floor(gc / 2)
              if (gr % 2 === 0 && gc % 2 === 0) return <span key={`${gr}-${gc}`} className="dab-dot" />
              if (gr % 2 === 0 && gc % 2 === 1) {
                const owner = data.hEdges[`${r},${c}`]
                return (
                  <button
                    key={`${gr}-${gc}`}
                    type="button"
                    className={`dab-edge-h dab-btn${owner ? ' claimed' : ''}`}
                    style={owner ? { background: colorOf(owner) } : undefined}
                    disabled={!isTurn || Boolean(owner)}
                    aria-label={`Horizontal edge row ${r + 1} column ${c + 1}`}
                    onClick={() => onAction({ type: 'edge', o: 'h', r, c })}
                  />
                )
              }
              if (gr % 2 === 1 && gc % 2 === 0) {
                const owner = data.vEdges[`${r},${c}`]
                return (
                  <button
                    key={`${gr}-${gc}`}
                    type="button"
                    className={`dab-edge-v dab-btn${owner ? ' claimed' : ''}`}
                    style={owner ? { background: colorOf(owner) } : undefined}
                    disabled={!isTurn || Boolean(owner)}
                    aria-label={`Vertical edge row ${r + 1} column ${c + 1}`}
                    onClick={() => onAction({ type: 'edge', o: 'v', r, c })}
                  />
                )
              }
              const boxOwner = data.boxes[`${r},${c}`]
              return (
                <span
                  key={`${gr}-${gc}`}
                  className={`dab-box${boxOwner ? ' owned' : ''}`}
                  style={boxOwner ? { background: `${colorOf(boxOwner)}33`, borderColor: colorOf(boxOwner) } : undefined}
                >
                  {boxOwner ? initialOf(boxOwner) : ''}
                </span>
              )
            }),
          )}
        </div>
      </div>
      <p className="generic-notice">Your boxes: <strong>{data.scores[playerId] ?? 0}</strong></p>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
