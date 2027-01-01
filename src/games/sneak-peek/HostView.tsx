import type { GenericPublicState } from '../adapter'
import { FitTiles, GameStage } from '../layout'
import { CardFace } from './CardFace'
import { HAND_SIZE, type RoundResult, type SneakCard, type SneakStage } from './logic'

export default function SneakPeekHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    stage: SneakStage
    current: number
    callerId: string | null
    round: number
    roundLimit: number | null
    deckCount: number
    discardTop: SneakCard | null
    ready: string[]
    totals: Record<string, number>
    lastRound: RoundResult | null
    notice: string
  }
  const caller = game.players.find((p) => p.id === data.callerId)
  const status = data.stage === 'peek'
    ? `Peek at your cards: ${data.ready.length} of ${game.players.length} ready`
    : data.stage === 'reveal'
      ? 'Cards revealed'
      : `${game.players[data.current]?.name ?? 'Player'}’s turn${caller ? ' · last round' : ''}`

  return (
    <GameStage
      game={game}
      label="Sneak Peek table"
      title={`Sneak Peek · Round ${data.round}${data.roundLimit === null ? '' : ` of ${data.roundLimit}`}`}
      status={status}
      notice={data.notice}
      score={(p, idx) => ({
        value: data.totals[p.id] ?? 0,
        detail: data.lastRound ? `+${data.lastRound.totals[p.id] ?? 0} this round`
          : p.id === data.callerId ? 'Called last round'
            : data.stage === 'peek' && data.ready.includes(p.id) ? 'Ready ✓'
              : idx === data.current ? undefined : 'points',
      })}
    >
      <div className="sneak-board">
        <div className="sneak-piles">
          <div><CardFace card={null} label="Deck" /><small>Deck {data.deckCount}</small></div>
          <div>{data.discardTop ? <CardFace card={data.discardTop} label="Discard" /> : null}<small>Discard</small></div>
        </div>
        <FitTiles ratio={0.66} gap={12}>
          {game.players.map((p, idx) => (
            <div key={p.id} className={`sneak-seat${idx === data.current ? ' active' : ''}`}>
              <strong>{p.name}</strong>
              <div className="sneak-grid">
                {Array.from({ length: HAND_SIZE }, (_, slot) => (
                  <CardFace key={slot} card={data.lastRound?.hands[p.id]?.[slot] ?? null} label={`${p.name} card ${slot + 1}`} />
                ))}
              </div>
            </div>
          ))}
        </FitTiles>
      </div>
    </GameStage>
  )
}
