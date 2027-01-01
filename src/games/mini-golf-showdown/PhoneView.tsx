import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { AimControls } from '../AimControls'
import { Fit, PhonePad } from '../layout'
import CourseView, { type GolfData } from './CourseView'
import { COURSES, COURSE_HEIGHT, COURSE_WIDTH, type Point } from './courses'

const RATIO = COURSE_WIDTH / COURSE_HEIGHT

function AimPad({
  game,
  from,
  info,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  from: Point
  info: string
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
    <PhonePad label="Mini-Golf controller" title="Drag to aim" info={info}
      board={<Fit ratio={RATIO}><CourseView game={game} aim={{ from, angle, power }} onAim={setAngle} /></Fit>}>
      <AimControls angle={angle} power={power} onAngle={setAngle} onPower={setPower} />
      <button
        type="button"
        className="button button-primary big-action"
        disabled={disabled}
        onClick={() => onAction({ type: 'shot', shot: data.shot, angle, power })}
      >
        Hit the ball
      </button>
    </PhonePad>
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
  const me = data.golfers.find((entry) => entry.id === playerId)
  const current = game.players[data.current]
  const myShot = game.phase === 'playing' && data.stage === 'aim' && current?.id === playerId
  const total = me?.card.reduce((sum, strokes) => sum + strokes, 0) ?? 0

  const info = `Hole ${data.hole + 1}: ${me?.card[data.hole] ?? 0} · all ${total}`

  return myShot && me ? (
    <AimPad key={data.shot} game={game} from={me.ball} info={info} disabled={disabled} onAction={onAction} />
  ) : (
    <PhonePad
      label="Mini-Golf controller"
      title={data.stage === 'aim' ? `${current?.name ?? 'Player'} is aiming` : data.stage === 'rolling' ? 'Watch the ball!' : 'Hole complete'}
      info={info}
      notice={data.notice}
      board={<Fit ratio={RATIO}><CourseView game={game} /></Fit>}
    />
  )
}
