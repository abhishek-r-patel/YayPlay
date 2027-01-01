import { useCallback } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function MeteorHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as { aliveIds: string[]; holderId: string; heat: number; notice: string | null }
  const holder = game.players.find((p) => p.id === data.holderId)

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
    <GameStage
      game={game}
      label="Hot Potato Meteor board"
      title={`Hot Potato Meteor · Heat ${data.heat}`}
      status={`${holder?.name ?? 'Someone'} has the meteor!`}
      notice={data.notice}
      score={(p) => {
        const alive = data.aliveIds.includes(p.id)
        const holding = alive && p.id === data.holderId && game.phase === 'playing'
        return { value: alive ? (holding ? '☄️' : 'Safe') : '💥 Out', detail: holding ? 'Has the meteor' : undefined, out: !alive }
      }}
    >
      <SceneBoard ariaLabel="3D glowing meteor" tableRadius={4.6} cameraPos={[0, 4.8, 6.2]} onUpdate={update} onTick={tick} updateKey={data.heat}
        flat={<div className="big-board"><span className="big-sign is-ticking" aria-hidden="true">☄️</span>{game.phase === 'playing' ? <p className="big-line"><strong>{holder?.name}</strong> · Heat {data.heat}</p> : null}</div>} />
    </GameStage>
  )
}
