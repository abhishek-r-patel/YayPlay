import { useCallback, useRef, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { BOARD_PRESETS, squareToGrid } from './logic'
import type { BoardPresetId } from './logic'

const BOARD_SIZE = 7.4

function squareWorldPos(square: number): [number, number] {
  const { row, col } = squareToGrid(square)
  const cell = BOARD_SIZE / 10
  return [(col - 4.5) * cell, (row - 4.5) * cell]
}

function createSnakesBoardTexture(presetId: BoardPresetId): THREE.CanvasTexture {
  const preset = BOARD_PRESETS[presetId]
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const step = 1024 / 10

  for (let sq = 1; sq <= 100; sq++) {
    const { row, col } = squareToGrid(sq)
    ctx.fillStyle = sq === 100 ? '#F0C451' : sq % 3 === 0 ? '#D7E6DF' : sq % 2 === 0 ? '#FBF4E2' : '#E9D9B8'
    ctx.fillRect(col * step, row * step, step, step)
    ctx.strokeStyle = 'rgba(90, 58, 36, 0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(col * step, row * step, step, step)
    ctx.fillStyle = sq === 100 ? '#1b1f27' : '#4a3525'
    ctx.font = 'bold 28px Fredoka, sans-serif'
    ctx.fillText(String(sq), col * step + 10, row * step + 34)
    if (preset.ladders[sq] !== undefined) {
      ctx.fillStyle = '#1E6D61'
      ctx.font = 'bold 18px Nunito, sans-serif'
      ctx.fillText(`↗${preset.ladders[sq]}`, col * step + 10, row * step + step - 12)
    }
    if (preset.snakes[sq] !== undefined) {
      ctx.fillStyle = '#A92D32'
      ctx.font = 'bold 18px Nunito, sans-serif'
      ctx.fillText(`↘${preset.snakes[sq]}`, col * step + 10, row * step + step - 12)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

function createPawnMesh(color: string): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.22, 0.08),
    new THREE.Vector2(0.11, 0.34),
    new THREE.Vector2(0.17, 0.44),
    new THREE.Vector2(0.13, 0.56),
    new THREE.Vector2(0.001, 0.6),
  ]
  const geo = new THREE.LatheGeometry(pts, 20)
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.18 })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  return mesh
}

function buildSnakesScene(
  ctx: SceneContext,
  presetId: BoardPresetId,
  players: GenericPublicState['players'],
  positions: Record<string, number>,
  prevPositions: Record<string, number>,
  lastRoll: number | null,
) {
  ctx.content.clear()
  const preset = BOARD_PRESETS[presetId]

  // Framed real wooden board with printed 10×10 canvas texture
  const boardTex = createSnakesBoardTexture(presetId)
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_SIZE, 0.22, BOARD_SIZE),
    [
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0x4b3019, roughness: 0.65 }),
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x6d4829, roughness: 0.55 }),
    ],
  )
  board.position.y = 0.11
  board.receiveShadow = true
  board.castShadow = true
  ctx.content.add(board)

  // Real 3D wooden ladders (2 side rails + perpendicular rungs)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.52 })
  const rungMat = new THREE.MeshStandardMaterial({ color: 0xc28a42, roughness: 0.58 })
  for (const [f, t] of Object.entries(preset.ladders)) {
    const [x1, z1] = squareWorldPos(Number(f))
    const [x2, z2] = squareWorldPos(t)
    const p1 = new THREE.Vector3(x1, 0.28, z1)
    const p2 = new THREE.Vector3(x2, 0.3, z2)
    const dir = new THREE.Vector3().subVectors(p2, p1)
    const len = dir.length()
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.14)
    for (const side of [-1, 1]) {
      const a = p1.clone().addScaledVector(perp, side)
      const b = p2.clone().addScaledVector(perp, side)
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 4, 0.04, 8, false),
        railMat,
      )
      rail.castShadow = true
      ctx.content.add(rail)
    }
    const rungs = Math.max(4, Math.floor(len / 0.45))
    for (let i = 1; i < rungs; i++) {
      const mid = p1.clone().lerp(p2, i / rungs)
      const rung = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.LineCurve3(mid.clone().sub(perp), mid.clone().add(perp)),
          2, 0.028, 8, false,
        ),
        rungMat,
      )
      ctx.content.add(rung)
    }
  }

  // Sculpted winding 3D snakes with head & eyes
  Object.entries(preset.snakes).forEach(([f, t], idx) => {
    const [x1, z1] = squareWorldPos(Number(f))
    const [x2, z2] = squareWorldPos(t)
    const mx = (x1 + x2) / 2
    const mz = (z1 + z2) / 2
    const bend = idx % 2 === 0 ? 0.65 : -0.65
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x1, 0.32, z1),
      new THREE.Vector3(x1 + bend * 0.6, 0.42, (z1 + mz) / 2),
      new THREE.Vector3(mx - bend * 0.5, 0.38, mz),
      new THREE.Vector3(x2, 0.28, z2),
    ])
    const color = idx % 2 === 0 ? 0xb63237 : 0x2c6e49
    const body = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.085, 10, false),
      new THREE.MeshStandardMaterial({ color, roughness: 0.42 }),
    )
    body.castShadow = true
    ctx.content.add(body)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 14),
      new THREE.MeshStandardMaterial({ color, roughness: 0.36 }),
    )
    head.position.set(x1, 0.34, z1)
    head.scale.set(1.15, 0.78, 1.15)
    head.castShadow = true
    ctx.content.add(head)
  })

  // Tumbling 3D die off to the side
  const die = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.66, 0.66),
    new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.35 }),
  )
  die.position.set(BOARD_SIZE / 2 + 0.9, 0.6, 0)
  die.castShadow = true
  die.userData.dieRoll = lastRoll
  die.userData.spinTime = lastRoll ? 0.85 : 0
  ctx.content.add(die)

  // Glossy lathe pawns with animated hop
  players.forEach((p, idx) => {
    const sq = positions[p.id] ?? 1
    const prevSq = prevPositions[p.id] ?? sq
    const [tx, tz] = squareWorldPos(sq)
    const [sx, sz] = squareWorldPos(prevSq)
    const angle = (idx / Math.max(1, players.length)) * Math.PI * 2
    const ox = Math.cos(angle) * 0.14
    const oz = Math.sin(angle) * 0.14
    const pawn = createPawnMesh(p.color)
    pawn.position.set(sx + ox, 0.22, sz + oz)
    pawn.userData.pawnTarget = { x: tx + ox, z: tz + oz, hop: sq !== prevSq ? 1 : 0 }
    ctx.content.add(pawn)
  })
}

export default function SnakesHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const prevPosRef = useRef<Record<string, number>>({})
  const data = game.data as {
    presetId: BoardPresetId; positions: Record<string, number>
    current: number; lastRoll: number | null; lastMove: string | null
  }
  const preset = BOARD_PRESETS[data.presetId]
  const current = game.players[data.current]
  const winner = game.players.find((p) => p.id === game.winnerId)

  const update = useCallback((ctx: SceneContext) => {
    buildSnakesScene(ctx, data.presetId, game.players, data.positions, prevPosRef.current, data.lastRoll)
    prevPosRef.current = { ...data.positions }
  }, [data.presetId, game.players, data.positions, data.lastRoll])

  const tick = useCallback((ctx: SceneContext, dt: number) => {
    const k = Math.min(1, dt * 8)
    for (const obj of ctx.content.children) {
      if (obj.userData.pawnTarget) {
        const t = obj.userData.pawnTarget as { x: number; z: number; hop: number }
        obj.position.x += (t.x - obj.position.x) * k
        obj.position.z += (t.z - obj.position.z) * k
        const dist = Math.hypot(t.x - obj.position.x, t.z - obj.position.z)
        obj.position.y = 0.22 + (dist > 0.05 ? Math.sin(Math.min(1, dist) * Math.PI) * 0.65 : 0)
      }
      if (typeof obj.userData.spinTime === 'number' && obj.userData.spinTime > 0) {
        obj.userData.spinTime = Math.max(0, obj.userData.spinTime - dt)
        obj.rotation.x += dt * 11
        obj.rotation.y += dt * 9
      }
    }
  }, [])

  return (
    <section className="generic-game-host" aria-label="Snakes and Ladders board">
      <div className="generic-game-header">
        <h2>Snakes and Ladders · {preset.label}</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? `${winner?.name ?? 'Player'} reached square 100!`
            : `${current?.name ?? 'Player'}'s turn${data.lastRoll ? ` · Last roll: ${data.lastRoll}` : ''}`}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p, idx) => (
          <div key={p.id} className={`generic-score-chip${data.current === idx && game.phase === 'playing' ? ' active' : ''}`}>
            <span><i className="token-dot" style={{ background: p.color }} /> {p.name}</span>
            <strong>{data.positions[p.id] ?? 1}/100</strong>
          </div>
        ))}
      </div>
      {data.lastMove ? <p className="generic-notice" role="status">{data.lastMove}</p> : null}
      {fallback ? (
        <div className="snl-fallback-grid" aria-label="Snakes and Ladders 10 by 10 board">
          {Array.from({ length: 10 }, (_, row) =>
            Array.from({ length: 10 }, (_, col) => {
              const rowFromBottom = 9 - row
              const sq = rowFromBottom * 10 + (rowFromBottom % 2 === 0 ? col + 1 : 10 - col)
              const here = game.players.filter((p) => (data.positions[p.id] ?? 1) === sq)
              return (
                <div
                  key={sq}
                  className={`snl-cell${preset.ladders[sq] ? ' ladder' : ''}${preset.snakes[sq] ? ' snake' : ''}${sq === 100 ? ' goal' : ''}`}
                >
                  <small>{sq}</small>
                  {preset.ladders[sq] ? <span>↗{preset.ladders[sq]}</span> : null}
                  {preset.snakes[sq] ? <span>↘{preset.snakes[sq]}</span> : null}
                  <div className="snl-tokens">
                    {here.map((p) => <i key={p.id} style={{ background: p.color }} title={p.name} />)}
                  </div>
                </div>
              )
            }),
          )}
        </div>
      ) : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Snakes and Ladders tabletop"
          tableRadius={6.2}
          cameraPos={[0, 8.8, 5.6]}
          onUpdate={update}
          onTick={tick}
          updateKey={game.version}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
