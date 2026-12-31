import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { CardFace } from './CardFace'
import { HAND_SIZE, type RoundResult, type SneakCard, type SneakStage } from './logic'

export default function SneakPeekHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: SneakStage
    current: number
    callerId: string | null
    round: number
    roundLimit: number | null
    deckCount: number
    discardTop: SneakCard | null
    ready: string[]
    totals: Record<string, number>
    lastRound: RoundResult | null
    notice: string
  }
  const winner = game.players.find((p) => p.id === game.winnerId)
  const caller = game.players.find((p) => p.id === data.callerId)
  const status = game.phase === 'finished'
    ? winner ? `${winner.name} wins!` : 'It is a tie!'
    : data.stage === 'peek'
      ? `Peek at your cards (${data.ready.length}/${game.players.length} ready)`
      : data.stage === 'reveal'
        ? 'Cards revealed'
        : `${game.players[data.current]?.name ?? 'Player'}'s turn${caller ? ` · ${caller.name} called last round` : ''}`

  return (
    <section className="generic-game-host" aria-label="Sneak Peek table">
      <div className="generic-game-header">
        <h2>Sneak Peek · Round {data.round}{data.roundLimit === null ? ' · to 100' : ` of ${data.roundLimit}`}</h2>
        <p className="generic-status">{status}</p>
      </div>
      <div className="sneak-piles">
        <div><CardFace card={null} label="Deck" /><small>Deck · {data.deckCount}</small></div>
        <div>{data.discardTop ? <CardFace card={data.discardTop} label="Discard" /> : null}<small>Discard</small></div>
      </div>
      <div className="sneak-table">
        {game.players.map((p, idx) => (
          <div key={p.id} className={`generic-score-chip sneak-seat${idx === data.current ? ' active' : ''}`}>
            <span>{p.name}{p.id === data.callerId ? ' (called)' : ''}</span>
            <div className="sneak-grid">
              {Array.from({ length: HAND_SIZE }, (_, slot) => (
                <CardFace
                  key={slot}
                  card={data.lastRound?.hands[p.id]?.[slot] ?? null}
                  label={`${p.name} card ${slot + 1}`}
                />
              ))}
            </div>
            <strong>
              {data.lastRound ? `+${data.lastRound.totals[p.id] ?? 0} · ` : ''}Total {data.totals[p.id] ?? 0}
            </strong>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Sneak Peek tabletop"
          tableRadius={4.8}
          cameraPos={[0, 6.2, 5.2]}
          updateKey={`${data.round}-${data.stage}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
