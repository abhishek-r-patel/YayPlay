import { useCallback, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function MeteorHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as { aliveIds: string[]; holderId: string; heat: number; notice: string | null }
  const holder = game.players.find((p) => p.id === data.holderId)
  const winner = game.players.find((p) => p.id === game.winnerId)

  const update = useCallback((ctx: SceneContext) => {
    ctx.content.clear()
    const meteor = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.05, 1),
      new THREE.MeshStandardMaterial({ color: 0xd97236, emissive: 0xd4474d, emissiveIntensity: 0.45 + Math.min(0.8, data.heat * 0.15), roughness: 0.55 }),
    )
    meteor.position.set(0, 1.35, 0)
    meteor.castShadow = true
    meteor.userData.spin = true
    ctx.content.add(meteor)
  }, [data.heat])

  const tick = useCallback((ctx: SceneContext, dt: number) => {
    const speed = 1.4 + data.heat * 0.45
    for (const obj of ctx.content.children) {
      if (obj.userData.spin) {
        obj.rotation.y += dt * speed
        obj.rotation.x += dt * (speed * 0.5)
      }
    }
  }, [data.heat])

  return (
    <section className="generic-game-host" aria-label="Hot Potato Meteor board">
      <div className="generic-game-header">
        <h2>Hot Potato Meteor · Heat {data.heat}</h2>
        <p className="generic-status">
          {game.phase === 'finished' ? `${winner?.name ?? 'Player'} survives and wins!` : `Meteor at: ${holder?.name ?? '—'}`}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => {
          const alive = data.aliveIds.includes(p.id)
          const won = game.phase === 'finished' && game.winnerId === p.id
          return (
            <div key={p.id} className={`generic-score-chip${(p.id === data.holderId && alive) || won ? ' active' : ''}`}>
              <span>{p.name}</span>
              <strong>{won ? '🏆 Winner' : alive ? (p.id === data.holderId ? '☄️ Holding' : 'Alive') : '💥 Out'}</strong>
            </div>
          )
        })}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? (
        <div className="cc-fallback-word" aria-label="Meteor fallback">☄️ Heat {data.heat}</div>
      ) : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D glowing meteor" tableRadius={4.6} cameraPos={[0, 4.8, 6.2]} onUpdate={update} onTick={tick} updateKey={data.heat} onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
