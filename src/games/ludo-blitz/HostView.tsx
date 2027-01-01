import { useCallback, useRef } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import LudoBoard from './LudoBoard'
import { HOME_PROGRESS, SEAT_COLORS, SEAT_SHAPES } from './logic'
import { tokenCell } from './track'

const BOARD_SIZE = 7.4

function createClassicLudoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const step = 1024 / 15

  ctx.fillStyle = '#FAF6EE'
  ctx.fillRect(0, 0, 1024, 1024)

  const drawYard = (r: number, c: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(c * step, r * step, 6 * step, 6 * step)
    ctx.fillStyle = '#FAF6EE'
    ctx.fillRect((c + 1) * step, (r + 1) * step, 4 * step, 4 * step)
    for (const [dr, dc] of [[2, 2], [2, 4], [4, 2], [4, 4]] as const) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc((c + dc) * step, (r + dr) * step, step * 0.65, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  drawYard(0, 0, '#D4474D')
  drawYard(0, 9, '#1F5796')
  drawYard(9, 9, '#1E6D61')
  drawYard(9, 0, '#E2B13C')

  // Center 4-triangle Home
  const cx = 7.5 * step
  const cy = 7.5 * step
  const tri = (x1: number, y1: number, x2: number, y2: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.lineTo(cx, cy)
    ctx.closePath()
    ctx.fill()
  }
  tri(6 * step, 6 * step, 6 * step, 9 * step, '#D4474D')
  tri(6 * step, 6 * step, 9 * step, 6 * step, '#1F5796')
  tri(9 * step, 6 * step, 9 * step, 9 * step, '#1E6D61')
  tri(6 * step, 9 * step, 9 * step, 9 * step, '#E2B13C')

  const stars = new Set(['6,1', '2,6', '1,8', '6,12', '8,13', '12,8', '13,6', '8,2'])
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      const inYard = (r < 6 && c < 6) || (r < 6 && c >= 9) || (r >= 9 && c >= 9) || (r >= 9 && c < 6)
      const inCenter = r >= 6 && r < 9 && c >= 6 && c < 9
      if (inYard || inCenter) continue
      let fill = '#FAF6EE'
      if (r === 7 && c >= 1 && c <= 5) fill = '#D4474D'
      else if (c === 7 && r >= 1 && r <= 5) fill = '#1F5796'
      else if (r === 7 && c >= 9 && c <= 13) fill = '#1E6D61'
      else if (c === 7 && r >= 9 && r <= 13) fill = '#E2B13C'
      else if (r === 6 && c === 1) fill = '#D4474D'
      else if (r === 1 && c === 8) fill = '#1F5796'
      else if (r === 8 && c === 13) fill = '#1E6D61'
      else if (r === 13 && c === 6) fill = '#E2B13C'
      ctx.fillStyle = fill
      ctx.fillRect(c * step, r * step, step, step)
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'
      ctx.lineWidth = 2
      ctx.strokeRect(c * step, r * step, step, step)
      if (stars.has(`${r},${c}`)) {
        ctx.fillStyle = fill === '#FAF6EE' ? '#8F6820' : '#FFFFFF'
        ctx.font = 'bold 34px Fredoka, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('★', (c + 0.5) * step, (r + 0.68) * step)
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

function createLudoPawn(color: string): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.2, 0),
    new THREE.Vector2(0.18, 0.1),
    new THREE.Vector2(0.09, 0.34),
    new THREE.Vector2(0.14, 0.44),
    new THREE.Vector2(0.11, 0.54),
    new THREE.Vector2(0.001, 0.58),
  ]
  const mesh = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 18),
    new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.18 }),
  )
  mesh.castShadow = true
  return mesh
}

function gridToWorld(r: number, c: number): [number, number] {
  const cell = BOARD_SIZE / 15
  return [(c - 7) * cell, (r - 7) * cell]
}

function buildLudoScene(
  ctx: SceneContext,
  players: GenericPublicState['players'],
  tokens: Record<string, number[]>,
  prevTokens: Record<string, number[]>,
  lastRoll: number | null,
) {
  ctx.content.clear()
  const tex = createClassicLudoTexture()
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_SIZE, 0.22, BOARD_SIZE),
    [
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x4b3019, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
    ],
  )
  board.position.y = 0.11
  board.receiveShadow = true
  board.castShadow = true
  ctx.content.add(board)

  const die = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.64, 0.64),
    new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.35 }),
  )
  die.position.set(BOARD_SIZE / 2 + 0.85, 0.56, 0)
  die.castShadow = true
  die.userData.spinTime = lastRoll ? 0.85 : 0
  ctx.content.add(die)

  players.forEach((p, pIdx) => {
    const color = SEAT_COLORS[pIdx % 4]!
    const pTokens = tokens[p.id] ?? []
    const prevList = prevTokens[p.id] ?? pTokens
    pTokens.forEach((progress, tIdx) => {
      const [tx, tz] = gridToWorld(...tokenCell(pIdx, tIdx, progress))
      const [sx, sz] = gridToWorld(...tokenCell(pIdx, tIdx, prevList[tIdx] ?? progress))
      const pawn = createLudoPawn(color)
      pawn.position.set(sx, 0.22, sz)
      pawn.userData.pawnTarget = { x: tx, z: tz }
      ctx.content.add(pawn)
    })
  })
}

export default function LudoHostView({ game }: { game: GenericPublicState }) {
  const prevRef = useRef<Record<string, number[]>>({})
  const data = game.data as {
    mode: string; finish: string; tokens: Record<string, number[]>
    current: number; lastRoll: number | null; finishedOrder: string[]; notice: string | null
  }
  const active = game.players[data.current]

  const update = useCallback((ctx: SceneContext) => {
    buildLudoScene(ctx, game.players, data.tokens, prevRef.current, data.lastRoll)
    prevRef.current = structuredClone(data.tokens)
  }, [game.players, data.tokens, data.lastRoll])

  const tick = useCallback((ctx: SceneContext, dt: number) => {
    const k = Math.min(1, dt * 8)
    for (const obj of ctx.content.children) {
      if (obj.userData.pawnTarget) {
        const t = obj.userData.pawnTarget as { x: number; z: number }
        obj.position.x += (t.x - obj.position.x) * k
        obj.position.z += (t.z - obj.position.z) * k
        const dist = Math.hypot(t.x - obj.position.x, t.z - obj.position.z)
        obj.position.y = 0.22 + (dist > 0.05 ? Math.sin(Math.min(1, dist) * Math.PI) * 0.6 : 0)
      }
      if (typeof obj.userData.spinTime === 'number' && obj.userData.spinTime > 0) {
        obj.userData.spinTime = Math.max(0, obj.userData.spinTime - dt)
        obj.rotation.x += dt * 12
        obj.rotation.z += dt * 9
      }
    }
  }, [])

  return (
    <GameStage
      game={game}
      label="Ludo Blitz board"
      title={`Ludo Blitz · ${data.mode === 'classic' ? '4 tokens each' : '2 tokens each'}`}
      status={`${active?.name ?? 'Player'}’s turn${data.lastRoll ? ` · rolled ${data.lastRoll}` : ''}`}
      notice={data.notice}
      score={(p, idx) => {
        const tokens = data.tokens[p.id] ?? []
        return {
          value: `${tokens.filter((v) => v === HOME_PROGRESS).length} of ${tokens.length}`,
          detail: idx === data.current ? undefined : 'home',
          sign: <i className="seat-sign" style={{ background: SEAT_COLORS[idx % 4] }} aria-hidden="true">{SEAT_SHAPES[idx % 4]}</i>,
        }
      }}
    >
      <SceneBoard ariaLabel="3D Ludo Blitz board" tableRadius={6.2} cameraPos={[0, 8.8, 5.4]} onUpdate={update} onTick={tick} updateKey={game.version}
        flat={<LudoBoard game={game} />} />
    </GameStage>
  )
}
