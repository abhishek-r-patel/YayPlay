import { useCallback, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'

export default function BombPassHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as { aliveIds: string[]; holderId: string; notice: string | null }
  const holder = game.players.find((p) => p.id === data.holderId)
  const winner = game.players.find((p) => p.id === game.winnerId)

  const update = useCallback((ctx: SceneContext) => {
    ctx.content.clear()
    const bomb = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 28, 28),
      new THREE.MeshStandardMaterial({ color: 0x22262f, roughness: 0.3, metalness: 0.5 }),
    )
    bomb.position.set(0, 1.2, 0)
    bomb.castShadow = true
    bomb.userData.pulse = true
    ctx.content.add(bomb)
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xd4474d, emissive: 0xff6b35, emissiveIntensity: 1.2 }),
    )
    spark.position.set(0, 2.45, 0)
    ctx.content.add(spark)
  }, [])

  const tick = useCallback((ctx: SceneContext, _dt: number, elapsed: number) => {
    for (const obj of ctx.content.children) {
      if (obj.userData.pulse) {
        const s = 1 + Math.sin(elapsed * 7) * 0.08
        obj.scale.set(s, s, s)
      }
    }
  }, [])

  return (
    <section className="generic-game-host" aria-label="Bomb Pass board">
      <div className="generic-game-header">
        <h2>Bomb Pass</h2>
        <p className="generic-status">
          {game.phase === 'finished' ? `${winner?.name ?? 'Player'} survives and wins!` : `Holder: ${holder?.name ?? '—'} (hidden fuse!)`}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p) => {
          const alive = data.aliveIds.includes(p.id)
          const won = game.phase === 'finished' && game.winnerId === p.id
          return (
            <div key={p.id} className={`generic-score-chip${(p.id === data.holderId && alive) || won ? ' active' : ''}`}>
              <span>{p.name}</span>
              <strong>{won ? '🏆 Winner' : alive ? (p.id === data.holderId ? '💣 Holding' : 'Alive') : '💥 Out'}</strong>
            </div>
          )
        })}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? (
        <div className="cc-fallback-word" aria-label="Bomb Pass fallback">💣 {holder?.name ?? '—'}</div>
      ) : (
        <TabletopFrame className="generic-table-scene" ariaLabel="3D ticking bomb" tableRadius={4.6} cameraPos={[0, 4.8, 6.2]} onUpdate={update} onTick={tick} updateKey="bomb-static" onFallback={() => setFallback(true)} />
      )}
    </section>
  )
}
