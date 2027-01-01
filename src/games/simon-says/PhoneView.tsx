import { useEffect, useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import { SIMON_PADS } from './logic'
import type { SimonPad } from './logic'

export default function SimonPhoneView({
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
    stage: 'ready' | 'playback' | 'input' | 'reveal'; round: number; totalRounds: number
    sequence: SimonPad[]; length: number; submittedIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const [taps, setTaps] = useState<SimonPad[]>([])
  const submitted = data.submittedIds.includes(playerId)

  useEffect(() => { setTaps([]) }, [data.round])

  return (
    <PhonePad label="Simon Says controls" title={`Round ${data.round} of ${data.totalRounds}`} info={`${data.scores[playerId] ?? 0} points`}>
      {data.stage === 'input' && !submitted ? (
        <>
          <p className="pad-question simon-entered">{taps.length ? taps.map((id) => SIMON_PADS[id]!.shape).join(' ') : `Tap the ${data.length} pads in order`}</p>
          <div className="cc-tile-grid">
            {SIMON_PADS.map((p) => (
              <button key={p.id} type="button" className="cc-tile-btn" style={{ background: p.hex }} disabled={disabled} onClick={() => setTaps((cur) => [...cur, p.id])}>
                <span aria-hidden="true">{p.shape}</span>
                <strong>{p.label}</strong>
              </button>
            ))}
          </div>
          <div className="choice-row">
            <button type="button" className="button button-secondary" disabled={disabled || taps.length === 0} onClick={() => setTaps([])}>Clear</button>
            <button type="button" className="button button-primary" disabled={disabled || taps.length === 0} onClick={() => onAction({ type: 'submit', taps })}>Submit</button>
          </div>
        </>
      ) : <p className="pad-message"><span aria-hidden="true">{submitted ? '🔒' : '👀'}</span>{submitted ? 'Locked in! Waiting for the others…' : data.stage === 'ready' ? 'Get ready! Look at the TV…' : 'Watch the TV…'}</p>}
    </PhonePad>
  )
}
