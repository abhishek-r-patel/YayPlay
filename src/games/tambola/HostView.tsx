import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Volume2, VolumeX } from 'lucide-react'
import { readSoundEnabled } from '../../platform/lib/sound'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import { TambolaBoard, type TambolaData } from './TambolaBoard'

function boardTexture(called: readonly number[], current: number | null): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 840
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#70401f'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const set = new Set(called)
  const gap = 8
  const width = (canvas.width - gap * 11) / 10
  const height = (canvas.height - gap * 10) / 9
  for (let number = 1; number <= 90; number++) {
    const row = Math.floor((number - 1) / 10)
    const col = (number - 1) % 10
    const x = gap + col * (width + gap)
    const y = gap + row * (height + gap)
    ctx.fillStyle = number === current ? '#efb842' : set.has(number) ? '#207968' : '#d9c39d'
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, 18)
    ctx.fill()
    ctx.fillStyle = number === current || set.has(number) ? '#ffffff' : '#4b2d18'
    ctx.font = '700 48px Nunito, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(number), x + width / 2, y + height / 2 + 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 4
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function buildTambolaScene(ctx: SceneContext, called: readonly number[], current: number | null) {
  ctx.content.clear()
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.2, 5.15),
    [
      new THREE.MeshStandardMaterial({ color: 0x5a351f, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x5a351f, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: boardTexture(called, current), roughness: 0.64 }),
      new THREE.MeshStandardMaterial({ color: 0x3d2518, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ color: 0x5a351f, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x5a351f, roughness: 0.55 }),
    ],
  )
  board.position.y = 0.1
  board.receiveShadow = true
  board.castShadow = true
  ctx.content.add(board)

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 24, 18),
    new THREE.MeshStandardMaterial({ color: current ? 0xf0c451 : 0xd9c39d, roughness: 0.28, metalness: 0.08 }),
  )
  ball.position.set(0, 0.52, 3.25)
  ball.castShadow = true
  ball.userData.fresh = current !== null
  ctx.content.add(ball)
}

export default function TambolaHostView({ game, onHostAction }: {
  game: GenericPublicState
  onHostAction?: (action: unknown) => void
}) {
  const data = game.data as TambolaData
  const [voice, setVoice] = useState(() => typeof window === 'undefined' || !window.location.pathname.includes('/display'))
  const lastSpoken = useRef<number | null>(null)
  const update = useCallback((ctx: SceneContext) => {
    buildTambolaScene(ctx, data.called, data.currentNumber)
  }, [data.called, data.currentNumber])
  const tick = useCallback((ctx: SceneContext, dt: number) => {
    const ball = ctx.content.children.at(-1)
    if (ball?.userData.fresh) {
      ball.rotation.x += dt * 4
      ball.rotation.z += dt * 3
      ball.position.y = 0.52 + Math.abs(Math.sin(performance.now() / 120)) * 0.08
    }
  }, [])

  useEffect(() => {
    const number = data.currentNumber
    if (!voice || !number || number === lastSpoken.current || data.paused || !readSoundEnabled()) return
    lastSpoken.current = number
    if (typeof speechSynthesis === 'undefined') return
    const words = new SpeechSynthesisUtterance(`Number ${number}`)
    words.rate = 0.8
    words.volume = 0.9
    speechSynthesis.cancel()
    speechSynthesis.speak(words)
  }, [data.currentNumber, data.paused, voice])

  return (
    <GameStage
      game={game}
      label="Tambola number board"
      title="Tambola"
      status={data.paused ? (data.pauseReason === 'away' ? 'Paused until a player returns' : 'Paused by the host') : `${data.called.length} of 90 numbers called`}
      notice={<>
        <span>{data.notice}</span>
        {onHostAction ? <button type="button" className="button button-secondary compact" onClick={() => onHostAction({ type: data.paused ? 'resume' : 'pause' })}>
          {data.paused ? 'Resume' : 'Pause'}
        </button> : null}
        <button type="button" className="button button-secondary compact" aria-pressed={voice} onClick={() => setVoice((value) => !value)}>
          {voice ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}{voice ? 'Voice on' : 'Voice off'}
        </button>
      </>}
      score={(player) => ({ value: data.scores[player.id] ?? 0, active: false, detail: 'points' })}
      timer={false}
    >
      <div className="tambola-host-board">
        <SceneBoard
          ariaLabel={`3D Tambola number board. Current number ${data.currentNumber ?? 'not called yet'}`}
          tableRadius={5.9}
          cameraPos={[0, 7.8, 7.1]}
          onUpdate={update}
          onTick={tick}
          updateKey={game.version}
          flat={<TambolaBoard game={game} compact />}
        />
        <div className="tambola-summary" aria-label="Recent calls and prizes">
          <span>Last calls: {data.called.slice(-5).join(' · ') || 'none yet'}</span>
          <div>
            {data.prizes.map((prize) => {
              const names = prize.winnerIds.map((id) => game.players.find((player) => player.id === id)?.name ?? 'Player').join(' + ')
              return <i key={prize.id} className={prize.winnerIds.length ? 'won' : prize.open.length ? 'open' : ''}>{prize.label}: {names || (prize.open.length ? 'open' : 'waiting')}</i>
            })}
          </div>
        </div>
      </div>
    </GameStage>
  )
}
