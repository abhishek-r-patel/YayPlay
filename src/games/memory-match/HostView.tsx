import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function MemoryHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    pairCount: number
    progress: Record<string, { pairsFound: number; moves: number; completed: boolean; score: number }>
    notice: string | null
  }

  return (
    <GameStage
      game={game}
      label="Memory Match board"
      title="Memory Match"
      status={`Find all ${data.pairCount} pairs on your phone`}
      notice={data.notice}
      score={(p) => {
        const mine = data.progress[p.id]
        return { value: mine?.score ?? 0, detail: `${mine?.moves ?? 0} moves${mine?.completed ? ' · done ✓' : ''}`, active: mine?.completed }
      }}
    >
      <div className="race" role="group" aria-label="Pairs found">
        {game.players.map((p) => {
          const found = data.progress[p.id]?.pairsFound ?? 0
          return (
            <div key={p.id} className="race-row">
              <span><strong>{p.name}</strong> {found} of {data.pairCount} pairs</span>
              <div className="race-track"><i style={{ width: `${(found / data.pairCount) * 100}%`, background: p.color }} /></div>
            </div>
          )
        })}
      </div>
    </GameStage>
  )
}
