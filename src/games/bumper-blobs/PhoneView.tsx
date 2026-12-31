import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { AimControls } from '../AimControls'
import { useSecondsLeft } from '../useSecondsLeft'
import ArenaView, { type BumperData } from './ArenaView'
import type { Point } from './physics'

type Controls = { game: GenericPublicState; disabled: boolean; onAction: (payload: unknown) => void }

function AimPad({ game, disabled, onAction, from }: Controls & { from: Point }) {
  const data = game.data as BumperData
  // Starts aimed at the middle, the safe direction.
  const [angle, setAngle] = useState(() => (Math.round((Math.atan2(-from.y, -from.x) * 180) / Math.PI) + 360) % 360)
  const [power, setPower] = useState(40)
  const lock = (chosen: number) => onAction({ type: 'aim', shot: data.shot, angle, power: chosen })

  return (
    <>
      <ArenaView game={game} aim={{ from, angle, power }} onAim={setAngle} />
      <p>Drag on the platform to aim, or use the buttons. The dashed line is the next edge.</p>
      <AimControls angle={angle} power={power} onAngle={setAngle} onPower={setPower} />
      <button type="button" className="button button-primary" disabled={disabled} onClick={() => lock(power)}>
        Lock in launch
      </button>
      <button type="button" className="button button-secondary" disabled={disabled} onClick={() => lock(0)}>
        Stay still
      </button>
    </>
  )
}

// Listed as a 3×3 compass read row by row; null is the empty middle.
const ARROWS = [
  ['↖', 'up and left', 225],
  ['↑', 'up', 270],
  ['↗', 'up and right', 315],
  ['←', 'left', 180],
  null,
  ['→', 'right', 0],
  ['↙', 'down and left', 135],
  ['↓', 'down', 90],
  ['↘', 'down and right', 45],
] as const

function GhostPad({ game, disabled, onAction }: Controls) {
  const data = game.data as BumperData
  const [targetId, setTargetId] = useState<string | null>(null)

  return (
    <>
      <p>You are a ghost. Pick a blob, then an arrow to nudge it.</p>
      <ArenaView game={game} targetId={targetId} />
      <div className="blob-targets" role="group" aria-label="Blob to nudge">
        {data.blobs.map((blob, i) => blob.out ? null : (
          <button
            key={blob.id}
            type="button"
            className="button button-secondary"
            aria-pressed={blob.id === targetId}
            onClick={() => setTargetId(blob.id)}
          >
            <span className="blob-dot" style={{ background: game.players[i]!.color }} aria-hidden="true" />
            {game.players[i]!.name}
          </button>
        ))}
      </div>
      <div className="blob-arrows" role="group" aria-label="Nudge direction">
        {ARROWS.map((entry) => {
          if (entry === null) return <span key="middle" />
          const [arrow, label, angle] = entry
          return (
            <button
              key={angle}
              type="button"
              className="button button-primary"
              aria-label={`Nudge ${label}`}
              disabled={disabled || targetId === null}
              onClick={() => onAction({ type: 'nudge', shot: data.shot, targetId, angle })}
            >
              {arrow}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className="button button-secondary"
        disabled={disabled}
        onClick={() => onAction({ type: 'nudge', shot: data.shot, targetId: null })}
      >
        Skip this turn
      </button>
    </>
  )
}

export default function BumperBlobsPhoneView({ game, playerId, disabled, onAction }: Controls & { playerId: string }) {
  const data = game.data as BumperData
  const seconds = useSecondsLeft(data.remainingMs)
  const me = data.blobs.find((blob) => blob.id === playerId)
  const choosing = game.phase === 'playing' && data.stage === 'aim' && me !== undefined && !data.readyIds.includes(playerId)

  return (
    <section className="generic-phone-pad" aria-label="Bumper Blobs controller">
      <div className="generic-phone-head">
        <h2>Round {data.round + 1} of {data.rounds} · Turn {data.turn}</h2>
        <p>
          Your score {me?.score ?? 0}
          {choosing ? <> · <strong role="timer">{seconds}s</strong></> : null}
        </p>
      </div>
      {!choosing ? (
        <>
          <ArenaView game={game} />
          <p>
            {game.phase === 'finished'
              ? `Match over. You scored ${me?.score ?? 0}.`
              : data.stage === 'aim'
                ? 'Locked in. Waiting for the others…'
                : data.stage === 'rolling' ? 'Hold on!' : 'Next round soon.'}
          </p>
        </>
      ) : me.out ? (
        <GhostPad key={data.shot} game={game} disabled={disabled} onAction={onAction} />
      ) : (
        <AimPad key={data.shot} game={game} from={me} disabled={disabled} onAction={onAction} />
      )}
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
