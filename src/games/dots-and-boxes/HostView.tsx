import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import DotsBoard, { type DotsData } from './DotsBoard'

export default function DotsAndBoxesHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as DotsData
  return (
    <GameStage
      game={game}
      label="Dots and Boxes board"
      title="Dots and Boxes"
      status={`${game.players[data.current]?.name ?? 'Player'}’s turn`}
      notice={data.notice}
      score={(p, idx) => ({ value: data.scores[p.id] ?? 0, detail: idx === data.current ? undefined : 'boxes' })}
    >
      <DotsBoard game={game} />
    </GameStage>
  )
}
