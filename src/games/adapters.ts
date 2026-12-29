import type { GameModule } from './adapter'
import { bombPassModule } from './bomb-pass/logic'
import { colourClashModule } from './colour-clash/logic'
import { fibFinderModule } from './fib-finder/logic'
import { fourInARowModule } from './four-in-a-row/logic'
import { meteorModule } from './hot-potato-meteor/logic'
import { ludoBlitzModule } from './ludo-blitz/logic'
import { make21Module } from './make-21/logic'
import { noughtsModule } from './noughts-and-crosses/logic'
import { quizShowModule } from './quiz-show/logic'
import { simonSaysModule } from './simon-says/logic'
import { snakesModule } from './snakes-and-ladders/logic'
import { wordRushModule } from './word-rush/logic'

export const gameAdapters = new Map<string, GameModule<any>>([
  [noughtsModule.id, noughtsModule],
  [fourInARowModule.id, fourInARowModule],
  [snakesModule.id, snakesModule],
  [make21Module.id, make21Module],
  [ludoBlitzModule.id, ludoBlitzModule],
  [colourClashModule.id, colourClashModule],
  [simonSaysModule.id, simonSaysModule],
  [quizShowModule.id, quizShowModule],
  [wordRushModule.id, wordRushModule],
  [fibFinderModule.id, fibFinderModule],
  [bombPassModule.id, bombPassModule],
  [meteorModule.id, meteorModule],
])

export function findGameAdapter(gameKey: string): GameModule<any> | undefined {
  return gameAdapters.get(gameKey)
}
