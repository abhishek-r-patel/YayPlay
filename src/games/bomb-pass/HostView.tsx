import { useCallback } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function BombPassHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as { aliveIds: string[]; holderId: string; notice: string | null }
  const holder = game.players.find((p) => p.id === data.holderId)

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
    <GameStage
      game={game}
      label="Bomb Pass board"
      title="Bomb Pass"
      status={`${holder?.name ?? 'Someone'} has the bomb. Nobody knows when it blows!`}
      notice={data.notice}
      score={(p) => {
        const alive = data.aliveIds.includes(p.id)
        const holding = alive && p.id === data.holderId && game.phase === 'playing'
        return { value: alive ? (holding ? '💣' : 'Safe') : '💥 Out', detail: holding ? 'Has the bomb' : undefined, out: !alive }
      }}
    >
      <SceneBoard ariaLabel="3D ticking bomb" tableRadius={4.6} cameraPos={[0, 4.8, 6.2]} onUpdate={update} onTick={tick} updateKey="bomb-static"
        flat={<div className="big-board"><span className="big-sign is-ticking" aria-hidden="true">💣</span>{game.phase === 'playing' ? <p className="big-line"><strong>{holder?.name}</strong></p> : null}</div>} />
    </GameStage>
  )
}
