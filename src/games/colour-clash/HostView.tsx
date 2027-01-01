import { useCallback } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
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
  const texture = new THREE.CanvasTexture(canvas)
  // Without this the inks look faded, and telling colours apart is the whole game.
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export default function ColourClashHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    stage: 'question' | 'reveal'; round: number; totalRounds: number
    prompt: ClashPrompt; answeredIds: string[]; scores: Record<string, number>
    kidsMode: boolean; notice: string | null
  }
  const inkInfo = CLASH_COLORS.find((c) => c.id === data.prompt.ink)!
  const wordInfo = CLASH_COLORS.find((c) => c.id === data.prompt.word)!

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
    <GameStage
      game={game}
      label="Colour Clash board"
      title={`Colour Clash · Round ${data.round} of ${data.totalRounds}`}
      status={data.stage === 'question' ? `${data.answeredIds.length} of ${game.players.length} answered` : `The ink was ${inkInfo.label}`}
      notice={data.notice}
      score={(p) => {
        const done = data.stage === 'question' && data.answeredIds.includes(p.id)
        return { value: data.scores[p.id] ?? 0, detail: done ? 'Answered ✓' : undefined, active: done }
      }}
    >
      <SceneBoard ariaLabel={`The word ${wordInfo.label} in coloured ink`} tableRadius={5} cameraPos={[0, 6.2, 4.8]}
        onUpdate={update} onTick={tick} updateKey={`${data.round}-${data.stage}`}
        flat={<div className="cc-fallback-word"><span style={{ color: inkInfo.hex }}>{wordInfo.label.toUpperCase()}</span></div>} />
    </GameStage>
  )
}
