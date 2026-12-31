import { guessingModule, type GuessState } from '../guessing/logic'
import { packShapes, unpackShapes, type Shape } from './shapes'

export type ShapeState = GuessState<Shape[]>

/** The artist's phone sends the whole sculpture each time, so a lost message fixes itself. */
export const shapeAndGuessModule = guessingModule<Shape[]>({
  id: 'shape-and-guess',
  name: 'Shape & Guess',
  doing: 'building',
  action: 'build',
  defaultSeconds: 100,
  empty: [],
  apply: (_, { scene }) => unpackShapes(scene),
  pack: packShapes,
})
