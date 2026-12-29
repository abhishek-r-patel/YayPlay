import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import type { MeteorPrompt } from './logic'

export default function MeteorPhoneView({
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
  const [dir, setDir] = useState<'left' | 'right'>('right')
  const data = game.data as {
    aliveIds: string[]; holderId: string; heat: number; prompt: MeteorPrompt; notice: string | null
  }
  const alive = data.aliveIds.includes(playerId)
  const won = game.phase === 'finished' && game.winnerId === playerId
  const holding = alive && data.holderId === playerId && game.phase === 'playing'

  return (
    <section className="generic-phone-pad" aria-label="Hot Potato Meteor controls">
      <div className="generic-phone-head">
        <strong>{won ? '🏆 You win!' : !alive ? 'Eliminated 💥' : holding ? 'FLING THE METEOR ☄️' : `Heat ${data.heat}`}</strong>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {holding ? (
        <>
          <div className="bj-action-row">
            <button type="button" className={dir === 'left' ? 'btn-primary' : 'btn-secondary'} disabled={disabled} onClick={() => setDir('left')}>← Fling Left</button>
            <button type="button" className={dir === 'right' ? 'btn-primary' : 'btn-secondary'} disabled={disabled} onClick={() => setDir('right')}>Fling Right →</button>
          </div>
          <p className="generic-notice">Solve: <strong>{data.prompt.prompt}</strong></p>
          <div className="cc-tile-grid">
            {data.prompt.options.map((opt, idx) => (
              <button key={idx} type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'fling', choice: idx, dir })}>
                {opt}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  )
}
