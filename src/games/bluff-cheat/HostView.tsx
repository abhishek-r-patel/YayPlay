import { useState } from 'react'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function BluffCheatHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    handCounts: Record<string, number>
    pileSize: number
    current: number
    declaredRank: string
    lastPlay: { playerId: string; declaredRank: string; count: number } | null
    bluffOpen: boolean
    notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)
  const lastPlayer = data.lastPlay ? game.players.find((p) => p.id === data.lastPlay!.playerId) : null

  return (
    <section className="generic-game-host" aria-label="Bluff / Cheat board">
      <div className="generic-game-header">
        <h2>Bluff / Cheat · Target rank: {data.declaredRank}</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Game over!'
            : data.bluffOpen && data.lastPlay
              ? `${lastPlayer?.name ?? 'Player'} played ${data.lastPlay.count}× ${data.lastPlay.declaredRank} — BLUFF window open!`
              : `${game.players[data.current]?.name ?? 'Player'}'s turn`}
        </p>
      </div>
      <div className={`bluff-pile-banner${data.bluffOpen ? ' is-open' : ''}`}>
        <strong>{data.pileSize}</strong>
        <span>card{data.pileSize === 1 ? '' : 's'} in center pile</span>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p, idx) => (
          <div key={p.id} className={`generic-score-chip${idx === data.current && game.phase === 'playing' ? ' active' : ''}`}>
            <span>{p.name}</span>
            <strong>{data.handCounts[p.id] ?? 0} cards</strong>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Bluff Cheat tabletop"
          tableRadius={4.8}
          cameraPos={[0, 6.2, 5.2]}
          updateKey={`${data.pileSize}-${data.bluffOpen}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
