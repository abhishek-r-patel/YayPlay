import type { GenericPublicState } from '../adapter'
import { FitTiles, GameStage } from '../layout'

export default function BattleshipsHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    gridSize: number
    publicFleets: Record<string, { hits: string[]; misses: string[]; intact: number; total: number }>
    eliminated: string[]
    current: number
    notice: string | null
    stage: 'placing' | 'battle'
    ready: string[]
  }
  const placing = data.stage === 'placing' && game.phase === 'playing'

  return (
    <GameStage
      game={game}
      label="Battleships board"
      title="Battleships"
      status={placing
        ? `Placing ships: ${data.ready.length} of ${game.players.length} ready`
        : `${game.players[data.current]?.name ?? 'Captain'}’s turn to fire`}
      notice={data.notice}
      score={(p) => {
        const fleet = data.publicFleets[p.id]
        const out = data.eliminated.includes(p.id)
        return {
          value: out ? 'Sunk' : placing ? (data.ready.includes(p.id) ? 'Ready ✓' : 'Placing') : `${fleet?.intact ?? 0} of ${fleet?.total ?? 0}`,
          detail: !out && !placing && p.id !== game.players[data.current]?.id ? 'squares left' : undefined,
          out,
        }
      }}
    >
      <FitTiles ratio={0.84} gap={12}>
        {game.players.map((p, idx) => {
          const fleet = data.publicFleets[p.id] ?? { hits: [], misses: [], intact: 0, total: 0 }
          const out = data.eliminated.includes(p.id)
          return (
            <div key={p.id} className={`bs-fleet-card${!placing && idx === data.current && game.phase === 'playing' ? ' active' : ''}${out ? ' eliminated' : ''}`}>
              <strong>{p.name}</strong>
              <div className="bs-mini-grid" style={{ gridTemplateColumns: `repeat(${data.gridSize}, 1fr)` }}>
                {Array.from({ length: data.gridSize * data.gridSize }, (_, i) => {
                  const cell = `${Math.floor(i / data.gridSize)},${i % data.gridSize}`
                  const mark = fleet.hits.includes(cell) ? ' hit' : fleet.misses.includes(cell) ? ' miss' : ''
                  return <span key={cell} className={`bs-mini-cell${mark}`} />
                })}
              </div>
            </div>
          )
        })}
      </FitTiles>
    </GameStage>
  )
}
