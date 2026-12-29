import { useCallback, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { CLASH_COLORS } from './logic'
import type { ClashPrompt } from './logic'

function createWordTexture(word: string, inkHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#FAF6EE'
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = '#C9BEAA'
  ctx.lineWidth = 10
  ctx.strokeRect(8, 8, 496, 240)
  ctx.fillStyle = inkHex
  ctx.font = 'bold 92px Fredoka, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(word.toUpperCase(), 256, 128)
  return new THREE.CanvasTexture(canvas)
}

export default function ColourClashHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: 'question' | 'reveal'; round: number; totalRounds: number
    prompt: ClashPrompt; answeredIds: string[]; scores: Record<string, number>
    kidsMode: boolean; notice: string | null
  }
  const inkInfo = CLASH_COLORS.find((c) => c.id === data.prompt.ink)!
  const wordInfo = CLASH_COLORS.find((c) => c.id === data.prompt.word)!
  const winner = game.players.find((p) => p.id === game.winnerId)

  const update = useCallback((ctx: SceneContext) => {
    ctx.content.clear()
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.22, 2.7),
      new THREE.MeshStandardMaterial({ map: createWordTexture(wordInfo.label, inkInfo.hex), roughness: 0.48 }),
    )
    card.position.set(0, 0.2, 0)
    card.castShadow = true
    card.userData.float = true
    ctx.content.add(card)
  }, [wordInfo.label, inkInfo.hex])

  const tick = useCallback((ctx: SceneContext, _dt: number, elapsed: number) => {
    for (const obj of ctx.content.children) {
      if (obj.userData.float) obj.position.y = 0.22 + Math.sin(elapsed * 2.4) * 0.06
    }
  }, [])

  return (
    <section className="generic-game-host" aria-label="Colour Clash board">
      <div className="generic-game-header">
        <h2>Colour Clash {data.kidsMode ? '· Kids mode' : ''}</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : `Round ${data.round} of ${data.totalRounds} · ${data.answeredIds.length}/${game.players.length} answered`}
        </p>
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
      {fallback ? (
        <div className="cc-fallback-word" style={{ color: inkInfo.hex }}>{wordInfo.label.toUpperCase()}</div>
      ) : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Colour Clash tabletop"
          tableRadius={5.0}
          cameraPos={[0, 6.2, 4.8]}
          onUpdate={update}
          onTick={tick}
          updateKey={`${data.round}-${data.stage}`}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
