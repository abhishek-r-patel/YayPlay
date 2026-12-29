import type { GameModule } from './adapter'
import { fourInARowModule } from './four-in-a-row/logic'
import { ludoBlitzModule } from './ludo-blitz/logic'
import { make21Module } from './make-21/logic'
import { noughtsModule } from './noughts-and-crosses/logic'
import { snakesModule } from './snakes-and-ladders/logic'

export const gameAdapters = new Map<string, GameModule<any>>([
  [noughtsModule.id, noughtsModule],
  [fourInARowModule.id, fourInARowModule],
  [snakesModule.id, snakesModule],
  [make21Module.id, make21Module],
  [ludoBlitzModule.id, ludoBlitzModule],
])

export function findGameAdapter(gameKey: string): GameModule<any> | undefined {
  return gameAdapters.get(gameKey)
}
