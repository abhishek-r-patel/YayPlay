import { useCallback, useEffect, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { SIMON_PADS } from './logic'
import type { SimonPad } from './logic'

export default function SimonHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const [litPad, setLitPad] = useState<SimonPad | null>(null)
  const data = game.data as {
    stage: 'playback' | 'input' | 'reveal'; round: number; totalRounds: number
    sequence: SimonPad[]; length: number; submittedIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const winner = game.players.find((p) => p.id === game.winnerId)

  const sequenceKey = data.sequence.join(',')
  useEffect(() => {
    if (data.stage !== 'playback') { setLitPad(null); return }
    const timers: number[] = []
    data.sequence.forEach((pad, idx) => {
      timers.push(window.setTimeout(() => setLitPad(pad), idx * 800))
      timers.push(window.setTimeout(() => setLitPad(null), idx * 800 + 520))
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [data.stage, data.round, sequenceKey])

  const update = useCallback((ctx: SceneContext) => {
    ctx.content.clear()
    SIMON_PADS.forEach((p, idx) => {
      const x = (idx % 2 === 0 ? -1 : 1) * 1.35
      const z = (idx < 2 ? -1 : 1) * 1.35
      const isLit = litPad === p.id
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, isLit ? 0.56 : 0.34, 2.1),
        new THREE.MeshStandardMaterial({
          color: p.hex,
          roughness: 0.32,
          emissive: isLit ? p.hex : '#000000',
          emissiveIntensity: isLit ? 0.85 : 0,
        }),
      )
      mesh.position.set(x, isLit ? 0.28 : 0.17, z)
      mesh.castShadow = true
      ctx.content.add(mesh)
    })
  }, [litPad])

  return (
    <section className="generic-game-host" aria-label="Simon Says board">
      <div className="generic-game-header">
        <h2>Simon Says</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : `Round ${data.round}/${data.totalRounds} · ${data.length} pads`}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => (
          <div key={p.id} className={`generic-score-chip${data.submittedIds.includes(p.id) ? ' active' : ''}`}>
            <span>{p.name}</span>
            <strong>{data.scores[p.id] ?? 0} pts</strong>
          </div>
        ))}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? (
        <div className="simon-fallback-grid">
          {SIMON_PADS.map((p) => (
            <div key={p.id} className={`simon-pad${litPad === p.id ? ' lit' : ''}`} style={{ background: p.hex }}>
              {p.shape} {p.label}
            </div>
          ))}
        </div>
      ) : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Simon Says pads"
          tableRadius={5.0}
          cameraPos={[0, 7.2, 4.8]}
          onUpdate={update}
          updateKey={`${game.version}-${litPad}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
