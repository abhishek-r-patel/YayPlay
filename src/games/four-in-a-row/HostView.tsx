import { useCallback, useRef } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import FourBoard from './FourBoard'
import { COLS, ROWS } from './logic'
import type { Disc } from './logic'

function buildConnect4(ctx: SceneContext, board: Disc[], winningCells: number[] | null, prevBoard: Disc[]) {
  // Aim at the middle of the upright rack, not the table it stands on.
  ctx.camera.lookAt(0, 3.3, 0)
  ctx.content.clear()
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1f5796, roughness: 0.42, metalness: 0.25 })
  const winMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.6, emissive: 0x5c400a })
  const p0Mat = new THREE.MeshStandardMaterial({ color: 0xd4474d, roughness: 0.34, metalness: 0.16 })
  const p1Mat = new THREE.MeshStandardMaterial({ color: 0xe2b13c, roughness: 0.34, metalness: 0.16 })
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.92 })

  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.2, 0.5), frameMat)
  boardMesh.position.set(0, 3.1, 0)
  boardMesh.castShadow = true
  boardMesh.receiveShadow = true
  ctx.content.add(boardMesh)

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 0.34, 1.85),
    new THREE.MeshStandardMaterial({ color: ctx.colors.wood, roughness: 0.55 }),
  )
  stand.position.set(0, 0.17, 0)
  stand.receiveShadow = true
  ctx.content.add(stand)

  const discGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.58, 28)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c
      const x = (c - 3) * 0.95
      const targetY = (ROWS - 1 - r) * 0.92 + 0.85
      const cell = board[idx]
      const isWin = winningCells?.includes(idx) ?? false
      const mesh = new THREE.Mesh(discGeo, cell === null ? holeMat : isWin ? winMat : cell === 0 ? p0Mat : p1Mat)
      mesh.rotation.x = Math.PI / 2
      const isNew = cell !== null && prevBoard[idx] !== cell
      mesh.position.set(x, isNew ? 7.4 : targetY, 0)
      if (cell !== null) {
        mesh.castShadow = true
        mesh.userData.targetY = targetY
        mesh.userData.vy = 0
        if (isNew) mesh.userData.falling = true
        if (isWin) mesh.userData.pulse = true
      }
      ctx.content.add(mesh)
    }
  }
}

export default function FourHostView({ game }: { game: GenericPublicState }) {
  const prevBoardRef = useRef<Disc[]>(Array<Disc>(ROWS * COLS).fill(null))
  const data = game.data as {
    bestOf: number; round: number; wins: Record<string, number>
    board: Disc[]; current: 0 | 1; winningCells: number[] | null; notice: string | null
  }
  const current = game.players[data.current]

  const update = useCallback((ctx: SceneContext) => {
    buildConnect4(ctx, data.board, data.winningCells, prevBoardRef.current)
    prevBoardRef.current = [...data.board]
  }, [data.board, data.winningCells])

  const tick = useCallback((ctx: SceneContext, dt: number, elapsed: number) => {
    for (const obj of ctx.content.children) {
      if (obj.userData.falling) {
        const targetY = obj.userData.targetY as number
        let vy = (obj.userData.vy as number) - 26 * dt
        obj.position.y += vy * dt
        if (obj.position.y <= targetY) {
          obj.position.y = targetY
          vy = Math.abs(vy) > 2.2 ? -vy * 0.36 : 0
          if (vy === 0) obj.userData.falling = false
        }
        obj.userData.vy = vy
      }
      if (obj.userData.pulse) {
        const s = 1 + Math.sin(elapsed * 6) * 0.08
        obj.scale.set(s, 1, s)
      }
    }
  }, [])

  return (
    <GameStage
      game={game}
      label="Four in a Row board"
      title={data.bestOf > 1 ? `Four in a Row · Round ${data.round} of ${data.bestOf}` : 'Four in a Row'}
      status={`${current?.name ?? 'Player'}’s turn`}
      notice={data.notice}
      score={(p, idx) => ({
        value: data.bestOf > 1 ? data.wins[p.id] ?? 0 : '',
        sign: <i className={`seat-disc disc-${idx}`} aria-hidden="true" />,
      })}
    >
      <SceneBoard ariaLabel="3D Four in a Row rack" tableRadius={5.8} cameraPos={[0, 4.6, 11.6]}
        onUpdate={update} onTick={tick} updateKey={game.version}
        flat={<FourBoard board={data.board} winningCells={data.winningCells} />} />
    </GameStage>
  )
}
