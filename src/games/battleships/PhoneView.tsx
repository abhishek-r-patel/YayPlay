import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { Fit, PhonePad } from '../layout'
import PlaceFleet from './PlaceFleet'

export default function BattleshipsPhoneView({
  game,
  privateState,
  playerId,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as {
    gridSize: number
    publicFleets: Record<string, { hits: string[]; misses: string[]; intact: number; total: number }>
    eliminated: string[]
    current: number
    notice: string | null
    stage: 'placing' | 'battle'
    ready: string[]
    shipSizes: number[]
  }
  const priv = (privateState?.data ?? {}) as { ownShips?: string[]; ownHits?: string[]; ownMisses?: string[] }
  const opponents = game.players.filter((p) => p.id !== playerId && !data.eliminated.includes(p.id))
  const [selectedTarget, setSelectedTarget] = useState<string>('')
  const targetId = opponents.some((p) => p.id === selectedTarget) ? selectedTarget : (opponents[0]?.id ?? '')
  const targetFleet = data.publicFleets[targetId] ?? { hits: [], misses: [], intact: 0, total: 0 }
  const active = game.players[data.current]
  const isTurn = game.phase === 'playing' && active?.id === playerId && !disabled

  const isOut = data.eliminated.includes(playerId)
  const cells = Array.from({ length: data.gridSize * data.gridSize }, (_, i) => ({ r: Math.floor(i / data.gridSize), c: i % data.gridSize }))
  const columns = { gridTemplateColumns: `repeat(${data.gridSize}, 1fr)` }
  const ownFleet = (
    <div className="bs-mini-grid" style={columns} role="img" aria-label="Your own ships, kept secret">
      {cells.map(({ r, c }) => {
        const cell = `${r},${c}`
        const look = priv.ownHits?.includes(cell) ? ' hit' : priv.ownShips?.includes(cell) ? ' ship' : priv.ownMisses?.includes(cell) ? ' miss' : ''
        return <span key={cell} className={`bs-mini-cell${look}`} />
      })}
    </div>
  )
  if (data.stage === 'placing') {
    return data.ready.includes(playerId)
      ? <PhonePad label="Battleships controller" title="Your fleet is ready" info="Waiting for the others…" board={<Fit>{ownFleet}</Fit>} />
      : <PlaceFleet key={game.gameId} gridSize={data.gridSize} shipSizes={data.shipSizes} disabled={disabled} onAction={onAction} />
  }
  return (
    <PhonePad
      label="Battleships controller"
      title={isOut ? 'Your ships are sunk' : isTurn ? 'Tap a square to fire' : 'Waiting'}
      info={opponents.length === 1 ? `Target: ${opponents[0]!.name}` : undefined}
      notice={data.notice}
      board={(
        <Fit>
          <div className="bs-target-grid" style={columns}>
            {cells.map(({ r, c }) => {
              const cell = `${r},${c}`
              const isHit = targetFleet.hits.includes(cell)
              const isMiss = targetFleet.misses.includes(cell)
              return (
                <button key={cell} type="button" className={`bs-cell${isHit ? ' hit' : isMiss ? ' miss' : ''}`}
                  disabled={!isTurn || !targetId || isHit || isMiss} aria-label={`Fire at row ${r + 1} column ${c + 1}`}
                  onClick={() => onAction({ type: 'fire', targetId, r, c })}>
                  {isHit ? '✕' : isMiss ? '•' : ''}
                </button>
              )
            })}
          </div>
        </Fit>
      )}
    >
      {opponents.length > 1 ? (
        <div className="choice-row" role="group" aria-label="Target fleet">
          {opponents.map((p) => (
            <button key={p.id} type="button" className={`button ${targetId === p.id ? 'button-primary' : 'button-secondary'}`}
              aria-pressed={targetId === p.id} onClick={() => setSelectedTarget(p.id)}>{p.name}</button>
          ))}
        </div>
      ) : null}
      <div className="bs-own-wrap"><span>Your ships (secret)</span>{ownFleet}</div>
    </PhonePad>
  )
}
