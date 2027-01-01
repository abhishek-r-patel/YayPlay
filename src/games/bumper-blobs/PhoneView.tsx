import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { AimControls } from '../AimControls'
import { Fit, PhonePad } from '../layout'
import ArenaView, { type BumperData } from './ArenaView'
import type { Point } from './physics'

type Controls = { game: GenericPublicState; disabled: boolean; onAction: (payload: unknown) => void }

function AimPad({ game, disabled, onAction, from, score }: Controls & { from: Point; score: number }) {
  const data = game.data as BumperData
  // Starts aimed at the middle, the safe direction.
  const [angle, setAngle] = useState(() => (Math.round((Math.atan2(-from.y, -from.x) * 180) / Math.PI) + 360) % 360)
  const [power, setPower] = useState(40)
  const lock = (chosen: number) => onAction({ type: 'aim', shot: data.shot, angle, power: chosen })

  return (
    <PhonePad label="Bumper Blobs controller" title="Drag to aim" info={`Score ${score}`}
      board={<Fit><ArenaView game={game} aim={{ from, angle, power }} onAim={setAngle} /></Fit>}>
      <AimControls angle={angle} power={power} onAngle={setAngle} onPower={setPower} />
      <div className="choice-row">
        <button type="button" className="button button-secondary" disabled={disabled} onClick={() => lock(0)}>Stay still</button>
        <button type="button" className="button button-primary" disabled={disabled} onClick={() => lock(power)}>Lock in launch</button>
      </div>
    </PhonePad>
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
    <PhonePad label="Bumper Blobs controller" title="You are a ghost" info="Pick a blob, then an arrow"
      board={<Fit><ArenaView game={game} targetId={targetId} /></Fit>}>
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
          if (entry === null) return (
            <button key="middle" type="button" className="button button-secondary" aria-label="Skip this turn" disabled={disabled}
              onClick={() => onAction({ type: 'nudge', shot: data.shot, targetId: null })}>Skip</button>
          )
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
    </PhonePad>
  )
}

export default function BumperBlobsPhoneView({ game, playerId, disabled, onAction }: Controls & { playerId: string }) {
  const data = game.data as BumperData
  const me = data.blobs.find((blob) => blob.id === playerId)
  const choosing = game.phase === 'playing' && data.stage === 'aim' && me !== undefined && !data.readyIds.includes(playerId)

  if (choosing) {
    return me.out
      ? <GhostPad key={data.shot} game={game} disabled={disabled} onAction={onAction} />
      : <AimPad key={data.shot} game={game} from={me} score={me.score} disabled={disabled} onAction={onAction} />
  }
  return (
    <PhonePad
      label="Bumper Blobs controller"
      title={data.stage === 'aim' ? 'Locked in. Waiting for the others…' : data.stage === 'rolling' ? 'Hold on!' : 'Next round soon'}
      info={me ? `Score ${me.score}` : undefined}
      notice={data.notice}
      board={<Fit><ArenaView game={game} /></Fit>}
    />
  )
}
