import type { GenericPublicState } from '../adapter'
import { Fit, GameStage } from '../layout'
import ArenaView, { type BumperData } from './ArenaView'

export default function BumperBlobsHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as BumperData
  return (
    <GameStage
      game={game}
      label="Bumper Blobs platform"
      title={`Bumper Blobs · Round ${data.round + 1} of ${data.rounds}`}
      status={data.stage === 'aim' ? 'Aim on your phone now' : data.stage === 'rolling' ? 'Launch!' : 'Round over'}
      notice={data.notice}
      score={(p) => {
        const blob = data.blobs.find((entry) => entry.id === p.id)
        const ready = data.stage === 'aim' && data.readyIds.includes(p.id)
        return {
          value: blob?.score ?? 0,
          detail: `${blob?.out ? 'Ghost' : 'On the platform'}${ready ? ' · ready ✓' : ''}`,
          active: ready,
        }
      }}
    >
      <Fit><ArenaView game={game} /></Fit>
    </GameStage>
  )
}
