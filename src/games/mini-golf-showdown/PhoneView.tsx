import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { AimControls } from '../AimControls'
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

  return (
    <>
      <CourseView game={game} aim={{ from, angle, power }} onAim={setAngle} />
      <p>Drag on the course to aim, or use the buttons.</p>
      <AimControls angle={angle} power={power} onAngle={setAngle} onPower={setPower} />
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
