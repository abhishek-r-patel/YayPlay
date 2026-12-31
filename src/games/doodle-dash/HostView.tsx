import type { GenericPublicState } from '../adapter'
import GuessingHostView, { type GuessData } from '../guessing/HostView'
import { unpackStrokes, type PackedStroke } from './drawing'
import Sketch from './Sketch'

export default function DoodleDashHostView({ game }: { game: GenericPublicState }) {
  const strokes = (game.data as GuessData).art as PackedStroke[]
  return (
    <GuessingHostView
      game={game}
      label="Doodle Dash easel"
      heading="Drawing"
      picture={<Sketch strokes={unpackStrokes(strokes)} />}
    />
  )
}
