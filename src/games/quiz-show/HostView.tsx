import { useCallback, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function QuizHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: 'question' | 'reveal'; round: number; totalRounds: number
    prompt: string; options: string[]; correctIndex: number | null
    answeredIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)
  const update = useCallback((ctx: SceneContext) => {
    ctx.content.clear()
    const colors = ['#d4474d', '#1f5796', '#1e6d61', '#d9a441']
    colors.forEach((hex, idx) => {
      const buzzer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.85, data.correctIndex === idx ? 0.56 : 0.34, 28),
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.3,
          emissive: data.correctIndex === idx ? hex : '#000000',
          emissiveIntensity: data.correctIndex === idx ? 0.65 : 0,
        }),
      )
      buzzer.position.set((idx - 1.5) * 2.1, 0.2, 0)
      buzzer.castShadow = true
      ctx.content.add(buzzer)
    })
  }, [data.correctIndex])

  return (
    <section className="generic-game-host" aria-label="Quiz Show board">
      <div className="generic-game-header">
        <h2>Quiz Show</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : `Question ${data.round}/${data.totalRounds} · ${data.answeredIds.length}/${game.players.length} buzzed`}
        </p>
      </div>
      <div className="party-prompt-card">
        <h3>{data.prompt}</h3>
        <div className="quiz-options-grid">
          {data.options.map((opt, idx) => (
            <div key={idx} className={`quiz-opt${data.correctIndex === idx ? ' is-correct' : ''}`}>
              <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
            </div>
          ))}
        </div>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => (
          <div key={p.id} className={`generic-score-chip${data.answeredIds.includes(p.id) ? ' active' : ''}`}>
            <span>{p.name}</span>
            <strong>{data.scores[p.id] ?? 0} pts</strong>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D Quiz Show buzzers" tableRadius={5.2} cameraPos={[0, 5.2, 7.2]} onUpdate={update} updateKey={game.version} onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
