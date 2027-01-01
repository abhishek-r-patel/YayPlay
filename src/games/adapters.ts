import type { GameModule } from './adapter'
import { autoNext } from './autoNext'
import { battleshipsModule } from './battleships/logic'
import { bluffCheatModule } from './bluff-cheat/logic'
import { bombDefuseModule } from './bomb-defuse/logic'
import { bumperBlobsModule } from './bumper-blobs/logic'
import { bombPassModule } from './bomb-pass/logic'
import { categoryCrunchModule } from './category-crunch/logic'
import { cityMaharajaModule } from './city-maharaja/logic'
import { colourClashModule } from './colour-clash/logic'
import { doodleDashModule } from './doodle-dash/logic'
import { shapeAndGuessModule } from './shape-and-guess/logic'
import { dotsAndBoxesModule } from './dots-and-boxes/logic'
import { fibFinderModule } from './fib-finder/logic'
import { fourInARowModule } from './four-in-a-row/logic'
import { meteorModule } from './hot-potato-meteor/logic'
import { ludoBlitzModule } from './ludo-blitz/logic'
import { make21Module } from './make-21/logic'
import { memoryMatchModule } from './memory-match/logic'
import { miniGolfModule } from './mini-golf-showdown/logic'
import { noughtsModule } from './noughts-and-crosses/logic'
import { passThePoisonModule } from './pass-the-poison/logic'
import { quizShowModule } from './quiz-show/logic'
import { simonSaysModule } from './simon-says/logic'
import { snakesModule } from './snakes-and-ladders/logic'
import { snapModule } from './snap/logic'
import { sneakPeekModule } from './sneak-peek/logic'
import { tambolaModule } from './tambola/logic'
import { wordRushModule } from './word-rush/logic'

export const gameAdapters = new Map<string, GameModule<any>>([
  [noughtsModule.id, noughtsModule],
  [fourInARowModule.id, fourInARowModule],
  [snakesModule.id, snakesModule],
  [make21Module.id, autoNext(make21Module, 'round-ended')],
  [ludoBlitzModule.id, ludoBlitzModule],
  [colourClashModule.id, autoNext(colourClashModule)],
  [simonSaysModule.id, autoNext(simonSaysModule)],
  [quizShowModule.id, autoNext(quizShowModule)],
  [wordRushModule.id, autoNext(wordRushModule)],
  [fibFinderModule.id, autoNext(fibFinderModule)],
  [bombPassModule.id, bombPassModule],
  [meteorModule.id, meteorModule],
  [categoryCrunchModule.id, autoNext(categoryCrunchModule)],
  [memoryMatchModule.id, memoryMatchModule],
  [dotsAndBoxesModule.id, dotsAndBoxesModule],
  [snapModule.id, snapModule],
  [passThePoisonModule.id, passThePoisonModule],
  [battleshipsModule.id, battleshipsModule],
  [bluffCheatModule.id, bluffCheatModule],
  [sneakPeekModule.id, sneakPeekModule],
  [bombDefuseModule.id, bombDefuseModule],
  [miniGolfModule.id, miniGolfModule],
  [bumperBlobsModule.id, bumperBlobsModule],
  [doodleDashModule.id, doodleDashModule],
  [shapeAndGuessModule.id, shapeAndGuessModule],
  [tambolaModule.id, tambolaModule],
  [cityMaharajaModule.id, cityMaharajaModule],
])

export function findGameAdapter(gameKey: string): GameModule<any> | undefined {
  return gameAdapters.get(gameKey)
}
