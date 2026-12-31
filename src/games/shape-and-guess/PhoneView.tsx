import type { GuessData } from '../guessing/HostView'
import GuessingPhoneView, { type GuessPhoneProps } from '../guessing/PhoneView'
import Builder from './Builder'
import Sculpture from './Sculpture'
import { unpackShapes } from './shapes'

export default function ShapeAndGuessPhoneView(props: GuessPhoneProps) {
  const data = props.game.data as GuessData
  const shapes = unpackShapes(data.art) ?? []
  return (
    <GuessingPhoneView
      {...props}
      label="Shape & Guess controller"
      heading="Sculpture"
      verb="Build"
      rule="No letters or numbers made from shapes!"
      picture={<Sculpture shapes={shapes} spin />}
      pad={
        <Builder
          key={data.turn}
          initial={shapes}
          onSend={(scene) => props.onAction({ type: 'build', turn: data.turn, scene })}
        />
      }
    />
  )
}
