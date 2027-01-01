import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import type { SnapCard } from './logic'

export default function SnapHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    deckCount: number
    pileSize: number
    topCard: SnapCard | null
    prevCard: SnapCard | null
    snapWindowOpen: boolean
    scores: Record<string, number>
    notice: string | null
  }
  const card = (value: SnapCard | null, side: string) => (
    <div className={`snap-card ${value ? `${side} ${value.color}` : 'empty'}`}>
      {value ? <><span>{value.rank}</span><small>{value.suit}</small></> : null}
    </div>
  )

  return (
    <GameStage
      game={game}
      label="Snap! board"
      title="Snap!"
      status={`${data.pileSize} in the pile · ${data.deckCount} to come`}
      notice={data.notice}
      score={(p) => ({ value: data.scores[p.id] ?? 0, detail: 'cards won' })}
    >
      <div className={`snap-pile-arena${data.snapWindowOpen ? ' match-live' : ''}`}>
        {card(data.prevCard, 'prev')}
        {card(data.topCard, 'top')}
        {data.snapWindowOpen ? <div className="snap-callout">SNAP!</div> : null}
      </div>
    </GameStage>
  )
}
