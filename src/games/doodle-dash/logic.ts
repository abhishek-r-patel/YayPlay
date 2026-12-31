import { guessingModule, type GuessState } from '../guessing/logic'
import { applyOps, packStrokes, type Stroke } from './drawing'

export type DoodleState = GuessState<Stroke[]>

export const doodleDashModule = guessingModule<Stroke[]>({
  id: 'doodle-dash',
  name: 'Doodle Dash',
  doing: 'drawing',
  action: 'draw',
  defaultSeconds: 80,
  empty: [],
  apply: (strokes, { ops }) => (Array.isArray(ops) && ops.length <= 100 ? applyOps(strokes, ops) : null),
  pack: packStrokes,
})
