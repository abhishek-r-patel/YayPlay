import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function PassThePoisonHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    lives: Record<string, number>
    eliminated: string[]
    round: number
    holderId: string | null
    targetId: string | null
    stage: 'choose-pass' | 'choose-accept'
    notice: string | null
  }
  const holder = game.players.find((p) => p.id === data.holderId)
  const target = game.players.find((p) => p.id === data.targetId)
  const winner = game.players.find((p) => p.id === game.winnerId)

  return (
    <section className="generic-game-host" aria-label="Pass the Poison board">
      <div className="generic-game-header">
        <h2>Pass the Poison · Round {data.round}</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} survives and wins!` : 'Game over!'
            : data.stage === 'choose-pass'
              ? `${holder?.name ?? 'Holder'} is secretly choosing the cups…`
              : `${target?.name ?? 'Target'} must Accept or Swap!`}
        </p>
      </div>
      <div className="poison-cups-stage" aria-hidden="true">
        <div className="poison-cup"><span>?</span></div>
        <div className="poison-cup"><span>?</span></div>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => {
          const hp = data.lives[p.id] ?? 0
          const out = data.eliminated.includes(p.id)
          const active = (data.stage === 'choose-pass' && p.id === data.holderId) || (data.stage === 'choose-accept' && p.id === data.targetId)
          return (
            <div key={p.id} className={`generic-score-chip${active && game.phase === 'playing' ? ' active' : ''}${out ? ' eliminated' : ''}`}>
              <span>{p.name}</span>
              <strong>{hp > 0 ? '♥'.repeat(hp) : 'OUT'}</strong>
            </div>
          )
        })}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Pass the Poison tabletop"
          tableRadius={4.8}
          cameraPos={[0, 6.2, 5.2]}
          updateKey={`${data.round}-${data.stage}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
