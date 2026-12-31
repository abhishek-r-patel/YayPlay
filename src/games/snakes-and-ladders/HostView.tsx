import { useCallback, useRef, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { BOARD_PRESETS, squareToGrid } from './logic'
import type { BoardPresetId } from './logic'
import { DieFace2D } from './DieFace2D'

const BOARD_SIZE = 7.4

function ordinal(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

function cellCenterPct(square: number): [number, number] {
  const { row, col } = squareToGrid(square)
  return [(col + 0.5) * 10, (row + 0.5) * 10]
}

function SnakesFallbackOverlay({ presetId }: { presetId: BoardPresetId }) {
  const preset = BOARD_PRESETS[presetId]
  return (
    <svg
      className="snl-fallback-overlay"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {/* Ladders: rails + rungs */}
      {Object.entries(preset.ladders).map(([from, to]) => {
        const [x1, y1] = cellCenterPct(Number(from))
        const [x2, y2] = cellCenterPct(to)
        const dx = x2 - x1
        const dy = y2 - y1
        const len = Math.hypot(dx, dy) || 1
        const nx = (-dy / len) * 1.15
        const ny = (dx / len) * 1.15
        const rungs = Math.max(3, Math.floor(len / 5.5))
        return (
          <g key={`ladder-${from}-${to}`} className="snl-svg-ladder">
            <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#6b421c" strokeWidth="1.05" strokeLinecap="round" />
            <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#6b421c" strokeWidth="1.05" strokeLinecap="round" />
            <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#c89248" strokeWidth="0.55" strokeLinecap="round" />
            <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#c89248" strokeWidth="0.55" strokeLinecap="round" />
            {Array.from({ length: rungs - 1 }, (_, i) => {
              const t = (i + 1) / rungs
              const mx = x1 + dx * t
              const my = y1 + dy * t
              return (
                <line
                  key={i}
                  x1={mx - nx}
                  y1={my - ny}
                  x2={mx + nx}
                  y2={my + ny}
                  stroke="#9c662d"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                />
              )
            })}
          </g>
        )
      })}
      {/* Snakes: curved tapered body + head + eyes */}
      {Object.entries(preset.snakes).map(([from, to], idx) => {
        const [x1, y1] = cellCenterPct(Number(from))
        const [x2, y2] = cellCenterPct(to)
        const dx = x2 - x1
        const dy = y2 - y1
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len
        const ny = dx / len
        const bend = (idx % 2 === 0 ? 1 : -1) * Math.min(8, Math.max(4, len * 0.16))
        const c1x = x1 + dx * 0.33 + nx * bend
        const c1y = y1 + dy * 0.33 + ny * bend
        const c2x = x1 + dx * 0.66 - nx * bend
        const c2y = y1 + dy * 0.66 - ny * bend
        const color = idx % 2 === 0 ? '#b63237' : '#2c6e49'
        const stripe = idx % 2 === 0 ? '#f0a6a8' : '#8ed0a9'
        const d = `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`
        return (
          <g key={`snake-${from}-${to}`} className="snl-svg-snake">
            <path d={d} fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2.3" strokeLinecap="round" />
            <path d={d} fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" />
            <path d={d} fill="none" stroke={stripe} strokeWidth="0.55" strokeDasharray="1.8 2.4" strokeLinecap="round" />
            <circle cx={x1} cy={y1} r="1.95" fill={color} stroke="#ffffff" strokeWidth="0.45" />
            <circle cx={x1 - 0.6} cy={y1 - 0.45} r="0.38" fill="#1b1f27" />
            <circle cx={x1 + 0.6} cy={y1 - 0.45} r="0.38" fill="#1b1f27" />
          </g>
        )
      })}
    </svg>
  )
}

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

const DIE_PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [[0.28, 0.28], [0.72, 0.72]],
  3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
  5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]],
  6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
}

// Target Euler angles that rotate each face of BoxGeometry (+x:3, -x:4, +y:1, -y:6, +z:2, -z:5) to face +Y (up)
const DIE_FACE_UP_ROTATION: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
  5: [Math.PI / 2, 0, 0],
  6: [Math.PI, 0, 0],
}

function createDieFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  // Ivory base
  ctx.fillStyle = '#faf6ee'
  ctx.fillRect(0, 0, size, size)

  // Subtle recessed rounded border so cube edges read sharply
  ctx.strokeStyle = 'rgba(74, 53, 37, 0.28)'
  ctx.lineWidth = 10
  ctx.strokeRect(10, 10, size - 20, size - 20)

  // Soft inner face highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 18, size - 36, size - 36)

  // Pips (classic red dot on 1, dark charcoal on 2-6)
  const pips = DIE_PIP_POSITIONS[value] ?? []
  const radius = value === 1 ? 30 : 24
  for (const [px, py] of pips) {
    const cx = px * size
    const cy = py * size
    ctx.beginPath()
    ctx.arc(cx, cy + 2, radius, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.fillStyle = value === 1 ? '#b63237' : '#1b1f27'
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 4
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const cachedDieMaterials: THREE.MeshStandardMaterial[] = []

function createDieMaterials(): THREE.MeshStandardMaterial[] {
  if (cachedDieMaterials.length === 6) return cachedDieMaterials
  // Three.js BoxGeometry material order: +x, -x, +y, -y, +z, -z (opposite faces sum to 7)
  const faces = [3, 4, 1, 6, 2, 5]
  for (const v of faces) {
    cachedDieMaterials.push(new THREE.MeshStandardMaterial({
      map: createDieFaceTexture(v),
      roughness: 0.32,
      metalness: 0.06,
    }))
  }
  return cachedDieMaterials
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

  // Tumbling 3D die off to the side with real pips that lands on the rolled number
  const die = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.86, 0.86),
    createDieMaterials(),
  )
  const targetRot = DIE_FACE_UP_ROTATION[lastRoll ?? 1] ?? [0, 0, 0]
  die.position.set(BOARD_SIZE / 2 + 1.0, 0.43, 0)
  die.rotation.set(targetRot[0], targetRot[1], targetRot[2])
  die.castShadow = true
  die.receiveShadow = true
  die.userData.dieRoll = lastRoll
  die.userData.targetRot = targetRot
  die.userData.spinTime = lastRoll ? 0.7 : 0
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
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d')
  const prevPosRef = useRef<Record<string, number>>({})
  const data = game.data as {
    presetId: BoardPresetId; positions: Record<string, number>
    finishedOrder?: string[]
    current: number; lastRoll: number | null; lastMove: string | null
  }
  const finishedOrder = data.finishedOrder ?? []
  const preset = BOARD_PRESETS[data.presetId]
  const current = game.players[data.current]
  const winner = game.players.find((p) => p.id === game.winnerId)
  const show2D = fallback || viewMode === '2d'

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
      if (typeof obj.userData.spinTime === 'number') {
        const targetRot = (obj.userData.targetRot as [number, number, number] | undefined) ?? [0, 0, 0]
        if (obj.userData.spinTime > 0) {
          obj.userData.spinTime = Math.max(0, obj.userData.spinTime - dt)
          obj.rotation.x += dt * 13
          obj.rotation.y += dt * 11
          obj.position.y = 0.43 + Math.sin(obj.userData.spinTime * Math.PI * 2) * 0.35
        } else {
          obj.rotation.set(targetRot[0], targetRot[1], targetRot[2])
          obj.position.y = 0.43
        }
      }
    }
  }, [])

  return (
    <section className="generic-game-host" aria-label="Snakes and Ladders board">
      <div className="generic-game-header">
        <div>
          <h2>Snakes and Ladders · {preset.label}</h2>
          <p className="generic-status">
            {game.phase === 'finished'
              ? `${winner?.name ?? 'Player'} won the race!`
              : `${current?.name ?? 'Player'}'s turn${data.lastRoll ? ` · Last roll: ${data.lastRoll}` : ''}`}
          </p>
        </div>
        {!fallback && (
          <button
            type="button"
            className="button button-secondary snl-view-toggle"
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
          >
            {show2D ? '3D board' : '2D board'}
          </button>
        )}
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p, idx) => {
          const rank = finishedOrder.indexOf(p.id)
          return (
            <div
              key={p.id}
              className={`generic-score-chip${data.current === idx && game.phase === 'playing' && rank === -1 ? ' active' : ''}${rank !== -1 ? ' finished' : ''}`}
            >
              <span><i className="token-dot" style={{ background: p.color }} /> {p.name}</span>
              <strong>{rank !== -1 ? `${ordinal(rank + 1)}` : `${data.positions[p.id] ?? 1}/100`}</strong>
            </div>
          )
        })}
      </div>
      {data.lastMove ? (
        <p className="generic-notice snl-host-move" role="status">
          {data.lastRoll ? <DieFace2D value={data.lastRoll} size={38} className="snl-host-die-svg" /> : null}
          <span>{data.lastMove}</span>
        </p>
      ) : null}
      {show2D ? (
        <div className="snl-fallback-wrap">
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
          <SnakesFallbackOverlay presetId={data.presetId} />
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
