import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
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
  const holding = alive && data.holderId === playerId && game.phase === 'playing'

  return (
    <PhonePad label="Hot Potato Meteor controls" title={!alive ? 'You are out' : holding ? 'Throw the meteor!' : 'You are safe for now'}
      info={`Heat ${data.heat}`} notice={data.notice}>
      {!holding ? <p className="pad-message"><span aria-hidden="true">{alive ? '😌' : '💥'}</span>{alive ? 'Watch out, it may come to you.' : 'Cheer for the others!'}</p> : (
        <>
          <div className="choice-row" role="group" aria-label="Which way?">
            {(['left', 'right'] as const).map((way) => (
              <button key={way} type="button" className={`button ${dir === way ? 'button-primary' : 'button-secondary'}`} aria-pressed={dir === way}
                disabled={disabled} onClick={() => setDir(way)}>{way === 'left' ? '← Left' : 'Right →'}</button>
            ))}
          </div>
          <p className="pad-question">{data.prompt.prompt}</p>
          <div className="cc-tile-grid">
            {data.prompt.options.map((opt, idx) => (
              <button key={idx} type="button" className="button button-primary big-answer" disabled={disabled} onClick={() => onAction({ type: 'fling', choice: idx, dir })}>{opt}</button>
            ))}
          </div>
        </>
      )}
    </PhonePad>
  )
}
