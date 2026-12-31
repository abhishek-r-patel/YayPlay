import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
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
  if (data.stage === 'placing') {
    return (
      <section className="generic-phone-pad" aria-label="Battleships controller">
        <div className="generic-phone-head">
          <h2>Battleships</h2>
          <p>{data.ready.includes(playerId) ? 'Fleet locked in. Waiting for the other captains…' : 'Place your ships. After 60 seconds they are placed for you.'}</p>
        </div>
        {!data.ready.includes(playerId) && (
          <PlaceFleet key={game.gameId} gridSize={data.gridSize} shipSizes={data.shipSizes} disabled={disabled} onAction={onAction} />
        )}
      </section>
    )
  }
  return (
    <section className="generic-phone-pad" aria-label="Battleships controller">
      <div className="generic-phone-head">
        <h2>Battleships</h2>
        <p>
          {game.phase === 'finished'
            ? game.winnerId === playerId ? 'Victory!' : 'Battle finished'
            : isOut
              ? 'Your fleet was sunk — watching the battle.'
              : isTurn ? 'Your turn — tap a square to fire!' : `Waiting for ${active?.name ?? 'captain'}…`}
        </p>
      </div>
      {opponents.length > 1 ? (
        <div className="poison-targets" role="group" aria-label="Target fleet">
          {opponents.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`button ${targetId === p.id ? 'button-primary' : 'button-secondary'}`}
              onClick={() => setSelectedTarget(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="bs-target-grid" style={{ gridTemplateColumns: `repeat(${data.gridSize}, 1fr)` }}>
        {Array.from({ length: data.gridSize * data.gridSize }, (_, i) => {
          const r = Math.floor(i / data.gridSize)
          const c = i % data.gridSize
          const ck = `${r},${c}`
          const isHit = targetFleet.hits.includes(ck)
          const isMiss = targetFleet.misses.includes(ck)
          return (
            <button
              key={ck}
              type="button"
              className={`bs-cell${isHit ? ' hit' : isMiss ? ' miss' : ''}`}
              disabled={!isTurn || !targetId || isHit || isMiss}
              aria-label={`Fire at row ${r + 1} column ${c + 1}`}
              onClick={() => onAction({ type: 'fire', targetId, r, c })}
            >
              {isHit ? '✕' : isMiss ? '•' : ''}
            </button>
          )
        })}
      </div>
      <div className="bs-own-wrap">
        <small>Your fleet (secret)</small>
        <div className="bs-mini-grid" style={{ gridTemplateColumns: `repeat(${data.gridSize}, 1fr)` }}>
          {Array.from({ length: data.gridSize * data.gridSize }, (_, i) => {
            const r = Math.floor(i / data.gridSize)
            const c = i % data.gridSize
            const ck = `${r},${c}`
            const ship = priv.ownShips?.includes(ck)
            const hit = priv.ownHits?.includes(ck)
            const miss = priv.ownMisses?.includes(ck)
            return <span key={ck} className={`bs-mini-cell${hit ? ' hit' : ship ? ' ship' : miss ? ' miss' : ''}`} />
          })}
        </div>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
