import { useEffect, useState } from 'react'
import type { GenericPublicState } from '../adapter'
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
    stage: 'playback' | 'input' | 'reveal'; round: number; totalRounds: number
    sequence: SimonPad[]; length: number; submittedIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const [taps, setTaps] = useState<SimonPad[]>([])
  const submitted = data.submittedIds.includes(playerId)

  useEffect(() => { setTaps([]) }, [data.round])

  return (
    <section className="generic-phone-pad" aria-label="Simon Says controls">
      <div className="generic-phone-head">
        <strong>Round {data.round}/{data.totalRounds} · {data.length} pads</strong>
        <span>{data.scores[playerId] ?? 0} pts</span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.stage === 'input' && !submitted ? (
        <>
          <div className="cc-tile-grid">
            {SIMON_PADS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="cc-tile-btn"
                style={{ background: p.hex }}
                disabled={disabled}
                onClick={() => setTaps((cur) => [...cur, p.id])}
              >
                <span>{p.shape}</span>
                <strong>{p.label}</strong>
              </button>
            ))}
          </div>
          <p className="generic-status">Entered: {taps.map((id) => SIMON_PADS[id]!.shape).join(' ') || '—'}</p>
          <div className="bj-action-row">
            <button type="button" className="btn-secondary" disabled={disabled || taps.length === 0} onClick={() => setTaps([])}>Clear</button>
            <button type="button" className="btn-primary" disabled={disabled || taps.length === 0} onClick={() => onAction({ type: 'submit', taps })}>Submit</button>
          </div>
        </>
      ) : data.stage === 'reveal' && game.phase === 'playing' ? (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Next round
        </button>
      ) : (
        <p className="generic-status">{submitted ? 'Locked in! Waiting for others…' : 'Watch the TV playback…'}</p>
      )}
    </section>
  )
}
