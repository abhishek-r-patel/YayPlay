import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function PassThePoisonHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    lives: Record<string, number>
    eliminated: string[]
    round: number
    holderId: string | null
    targetId: string | null
    stage: 'choose-pass' | 'choose-accept'
    notice: string | null
  }
  const holder = game.players.find((p) => p.id === data.holderId)?.name ?? 'Someone'
  const target = game.players.find((p) => p.id === data.targetId)?.name ?? 'Someone'
  const offered = data.stage === 'choose-accept'

  return (
    <GameStage
      game={game}
      label="Pass the Poison board"
      title={`Pass the Poison · Round ${data.round}`}
      status={offered ? `${target}, will you drink?` : `${holder} is secretly choosing a cup…`}
      notice={data.notice}
      score={(p) => {
        const lives = data.lives[p.id] ?? 0
        return { value: lives > 0 ? '♥'.repeat(lives) : 'Out', out: data.eliminated.includes(p.id) }
      }}
    >
      <div className="big-board">
        <div className="poison-cups-stage" aria-hidden="true">
          <div className="poison-cup"><span>?</span></div>
          <div className="poison-cup"><span>?</span></div>
        </div>
        {game.phase === 'playing' ? (
          <p className="big-line">{offered ? <><strong>{holder}</strong> offers a cup to <strong>{target}</strong></> : 'Which cup has the poison?'}</p>
        ) : null}
      </div>
    </GameStage>
  )
}
