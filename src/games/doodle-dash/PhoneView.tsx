import type { GuessData } from '../guessing/HostView'
import GuessingPhoneView, { type GuessPhoneProps } from '../guessing/PhoneView'
import DrawingPad from './DrawingPad'
import { unpackStrokes, type PackedStroke } from './drawing'
import Sketch from './Sketch'

export default function DoodleDashPhoneView(props: GuessPhoneProps) {
  const data = props.game.data as GuessData
  const strokes = unpackStrokes(data.art as PackedStroke[])
  return (
    <GuessingPhoneView
      {...props}
      label="Doodle Dash controller"
      heading="Drawing"
      verb="Draw"
      rule="No letters or numbers!"
      picture={<Sketch strokes={strokes} />}
      pad={
        <DrawingPad
          key={data.turn}
          initial={strokes}
          onSend={(ops) => props.onAction({ type: 'draw', turn: data.turn, ops })}
        />
      }
    />
  )
}
