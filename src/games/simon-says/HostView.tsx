import { useCallback, useEffect, useState } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { Fit, GameStage } from '../layout'
import { useSecondsLeft } from '../useSecondsLeft'
import { SIMON_PADS } from './logic'
import type { SimonPad } from './logic'

export default function SimonHostView({ game }: { game: GenericPublicState }) {
  const [litPad, setLitPad] = useState<SimonPad | null>(null)
  const data = game.data as {
    stage: 'ready' | 'playback' | 'input' | 'reveal'; round: number; totalRounds: number; remainingMs: number
    sequence: SimonPad[]; length: number; submittedIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const seconds = useSecondsLeft(data.remainingMs)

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

  const status = data.stage === 'ready' ? `Get ready… ${seconds}`
    : data.stage === 'playback' ? `Watch ${data.length} pads`
      : data.stage === 'input' ? 'Now repeat it on your phone' : 'Round over'

  return (
    <GameStage
      game={game}
      label="Simon Says board"
      title={`Simon Says · Round ${data.round} of ${data.totalRounds}`}
      status={status}
      notice={data.notice}
      timer={data.stage !== 'ready'}
      score={(p) => {
        const done = data.submittedIds.includes(p.id)
        return { value: data.scores[p.id] ?? 0, detail: done && data.stage === 'input' ? 'Done ✓' : undefined, active: done }
      }}
    >
      <SceneBoard ariaLabel="3D Simon Says pads" tableRadius={5} cameraPos={[0, 7.2, 4.8]} onUpdate={update} updateKey={`${game.version}-${litPad}`}
        flat={<Fit ratio={1.6}><div className="simon-fallback-grid">
          {SIMON_PADS.map((p) => (
            <div key={p.id} className={`simon-pad${litPad === p.id ? ' lit' : ''}`} style={{ background: p.hex }}>{p.shape} {p.label}</div>
          ))}
        </div></Fit>} />
    </GameStage>
  )
}
