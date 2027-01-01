import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function BluffCheatHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    handCounts: Record<string, number>
    pileSize: number
    current: number
    declaredRank: string
    lastPlay: { playerId: string; declaredRank: string; count: number } | null
    bluffOpen: boolean
    notice: string | null
  }
  const lastPlayer = data.lastPlay ? game.players.find((p) => p.id === data.lastPlay!.playerId)?.name ?? 'Player' : null

  return (
    <GameStage
      game={game}
      label="Bluff / Cheat board"
      title="Bluff / Cheat"
      status={data.bluffOpen ? 'True or a bluff? Tap BLUFF! on your phone' : `${game.players[data.current]?.name ?? 'Player'}’s turn`}
      notice={data.notice}
      score={(p) => ({ value: data.handCounts[p.id] ?? 0, detail: p.id === game.players[data.current]?.id ? undefined : 'cards left' })}
    >
      <div className={`big-board bluff-board${data.bluffOpen ? ' is-open' : ''}`}>
        <div className="card-stack" aria-label={`${data.pileSize} cards in the pile`}>
          <strong>{data.pileSize}</strong><span>in the pile</span>
        </div>
        {game.phase === 'playing' ? <p className="big-line">
          {data.bluffOpen && data.lastPlay
            ? <>{lastPlayer} says <strong>{data.lastPlay.count} × {data.lastPlay.declaredRank}</strong></>
            : <>Now play <strong>{data.declaredRank}</strong></>}
        </p> : null}
      </div>
    </GameStage>
  )
}
