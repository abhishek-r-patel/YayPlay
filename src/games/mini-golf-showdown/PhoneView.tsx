import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import CourseView, { type GolfData } from './CourseView'
import { COURSES, type Point } from './courses'

function AimPad({
  game,
  from,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  from: Point
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as GolfData
  const cup = COURSES[data.hole]!.cup
  const [angle, setAngle] = useState(
    () => (Math.round((Math.atan2(cup.y - from.y, cup.x - from.x) * 180) / Math.PI) + 360) % 360,
  )
  const [power, setPower] = useState(50)
  const turn = (by: number) => setAngle((value) => (value + by + 360) % 360)

  return (
    <>
      <CourseView game={game} aim={{ from, angle, power }} onAim={setAngle} />
      <p>Drag on the course to aim, or use the buttons.</p>
      <div className="golf-controls">
        <button type="button" className="button button-secondary" aria-label="Turn aim left 10 degrees" onClick={() => turn(-10)}>⟲ 10°</button>
        <button type="button" className="button button-secondary" aria-label="Turn aim left 2 degrees" onClick={() => turn(-2)}>⟲ 2°</button>
        <output aria-label="Aim angle">{angle}°</output>
        <button type="button" className="button button-secondary" aria-label="Turn aim right 2 degrees" onClick={() => turn(2)}>⟳ 2°</button>
        <button type="button" className="button button-secondary" aria-label="Turn aim right 10 degrees" onClick={() => turn(10)}>⟳ 10°</button>
      </div>
      <label className="golf-power">
        Power {power}
        <input type="range" min={1} max={100} value={power} onChange={(event) => setPower(Number(event.target.value))} />
      </label>
      <button
        type="button"
        className="button button-primary"
        disabled={disabled}
        onClick={() => onAction({ type: 'shot', shot: data.shot, angle, power })}
      >
        Hit the ball
      </button>
    </>
  )
}

export default function MiniGolfPhoneView({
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
  const data = game.data as GolfData
  const seconds = useSecondsLeft(data.remainingMs)
  const me = data.golfers.find((entry) => entry.id === playerId)
  const current = game.players[data.current]
  const myShot = game.phase === 'playing' && data.stage === 'aim' && current?.id === playerId
  const total = me?.card.reduce((sum, strokes) => sum + strokes, 0) ?? 0

  return (
    <section className="generic-phone-pad" aria-label="Mini-Golf controller">
      <div className="generic-phone-head">
        <h2>Hole {data.hole + 1} of {data.holeCount}</h2>
        <p>
          This hole {me?.card[data.hole] ?? 0} · Total {total}
          {myShot ? <> · <strong role="timer">{seconds}s</strong></> : null}
        </p>
      </div>
      {myShot && me ? (
        <AimPad key={data.shot} game={game} from={me.ball} disabled={disabled} onAction={onAction} />
      ) : (
        <>
          <CourseView game={game} />
          <p>
            {game.phase === 'finished'
              ? `Round over. You took ${total} strokes.`
              : data.stage === 'aim' ? `${current?.name ?? 'Player'} is aiming.` : 'Watch the ball.'}
          </p>
        </>
      )}
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
