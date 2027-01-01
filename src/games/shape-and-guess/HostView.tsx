import type { GenericPublicState } from '../adapter'
import GuessingHostView, { type GuessData } from '../guessing/HostView'
import Sculpture from './Sculpture'
import { unpackShapes } from './shapes'

export default function ShapeAndGuessHostView({ game }: { game: GenericPublicState }) {
  return (
    <GuessingHostView
      game={game}
      label="Shape & Guess stage"
      heading="Sculpture"
      picture={<Sculpture shapes={unpackShapes((game.data as GuessData).art) ?? []} spin />}
    />
  )
}
