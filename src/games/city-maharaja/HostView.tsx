import { useCallback, useRef } from 'react'
import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import { CITY_SPACES, boardCell, moneyInr, shortMoney } from './board'
import { CityBoard, SEAT_COLORS, SEAT_SIGNS, type CityData } from './CityBoard'
import { wealthFor } from './logic'

const CELL_X = 0.83
const CELL_Z = 0.84

function texture(data: CityData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1400
  canvas.height = 840
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f3e5c6'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const cw = canvas.width / 10
  const ch = canvas.height / 6
  CITY_SPACES.forEach((space, index) => {
    const { row, col } = boardCell(index)
    const owner = data.owners[index]
    ctx.fillStyle = space.kind === 'card' ? '#f0c451' : space.kind === 'special' ? '#d7b4db' : '#fbf4e2'
    ctx.fillRect(col * cw + 3, row * ch + 3, cw - 6, ch - 6)
    if (owner != null) {
      ctx.fillStyle = SEAT_COLORS[owner]!
      ctx.fillRect(col * cw + 3, row * ch + ch - 20, cw - 6, 17)
    }
    ctx.fillStyle = '#38291e'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 24px Nunito, sans-serif'
    ctx.fillText(space.short, col * cw + cw / 2, row * ch + 38, cw - 14)
    ctx.font = '700 19px Nunito, sans-serif'
    ctx.fillText(space.price ? shortMoney(space.price) : space.fee ? `Pay ${shortMoney(space.fee)}` : space.kind === 'card' ? 'KHABAR' : '', col * cw + cw / 2, row * ch + ch - 34, cw - 14)
  })
  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 4
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function dieTexture(value: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = '#6b482c'
  ctx.lineWidth = 9
  ctx.strokeRect(5, 5, 118, 118)
  const pips: Record<number, Array<[number, number]>> = {
    1: [[64, 64]],
    2: [[37, 37], [91, 91]],
    3: [[34, 34], [64, 64], [94, 94]],
    4: [[35, 35], [93, 35], [35, 93], [93, 93]],
    5: [[35, 35], [93, 35], [64, 64], [35, 93], [93, 93]],
    6: [[35, 28], [93, 28], [35, 64], [93, 64], [35, 100], [93, 100]],
  }
  ctx.fillStyle = '#9f342f'
  for (const [x, y] of pips[value] ?? []) {
    ctx.beginPath()
    ctx.arc(x, y, 10, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function world(index: number): [number, number] {
  const { row, col } = boardCell(index)
  return [(col - 4.5) * CELL_X, (row - 2.5) * CELL_Z]
}

function buildScene(ctx: SceneContext, game: GenericPublicState, data: CityData, previous: number[]) {
  ctx.content.clear()
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.2, 5.2),
    [
      new THREE.MeshStandardMaterial({ color: 0x76502d, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x76502d, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: texture(data), roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x4b3019 }),
      new THREE.MeshStandardMaterial({ color: 0x76502d, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x76502d, roughness: 0.6 }),
    ],
  )
  board.position.y = 0.1
  board.receiveShadow = true
  board.castShadow = true
  ctx.content.add(board)

  game.players.forEach((_, seat) => {
    const [x, z] = world(data.positions[seat]!)
    const [oldX, oldZ] = world(previous[seat] ?? data.positions[seat]!)
    const angle = (seat / game.players.length) * Math.PI * 2
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.15, 0.22, 4, 10),
      new THREE.MeshStandardMaterial({ color: SEAT_COLORS[seat], roughness: 0.3 }),
    )
    mesh.position.set(oldX + Math.cos(angle) * 0.2, 0.28, oldZ + Math.sin(angle) * 0.2)
    mesh.userData.target = { x: x + Math.cos(angle) * 0.2, z: z + Math.sin(angle) * 0.2 }
    mesh.castShadow = true
    ctx.content.add(mesh)
  })
  data.buildings.forEach((count, index) => {
    const [x, z] = world(index)
    for (let level = 0; level < count; level++) {
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.12 + level * 0.02, 0.11),
        new THREE.MeshStandardMaterial({ color: level === 2 ? 0xc28a20 : 0x397b66, roughness: 0.5 }),
      )
      building.position.set(x - 0.15 + level * 0.15, 0.28, z - 0.2)
      building.castShadow = true
      ctx.content.add(building)
    }
  })
  data.dice?.forEach((value, index) => {
    const die = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.62, 0.62),
      new THREE.MeshStandardMaterial({ map: dieTexture(value), roughness: 0.32 }),
    )
    die.position.set(-0.45 + index * 0.9, 0.43, 0.1)
    die.rotation.set(Math.PI / 8, index ? -0.25 : 0.25, 0)
    die.castShadow = true
    die.userData.die = true
    ctx.content.add(die)
  })
}

export default function CityMaharajaHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as CityData
  const previous = useRef<number[]>(data.positions)
  const update = useCallback((ctx: SceneContext) => {
    buildScene(ctx, game, data, previous.current)
    previous.current = [...data.positions]
  }, [data, game])
  const tick = useCallback((ctx: SceneContext, dt: number) => {
    ctx.content.children.forEach((object) => {
      if (object.userData.die && dt < 0.05) object.rotation.y += dt * 2
      if (!object.userData.target) return
      const target = object.userData.target as { x: number; z: number }
      const amount = Math.min(1, dt * 7)
      object.position.x += (target.x - object.position.x) * amount
      object.position.z += (target.z - object.position.z) * amount
    })
  }, [])
  return (
    <GameStage
      game={game}
      label="City Maharaja board"
      title={`City Maharaja · Round ${Math.min(data.round, data.rounds)} of ${data.rounds}`}
      status={data.stage === 'trade' ? `${game.players[data.current]?.name} is deciding on a trade` : `${game.players[data.current]?.name ?? 'Player'}’s turn`}
      notice={data.notice}
      score={(player, index) => ({
        value: data.bankrupt[index] ? 'Out' : moneyInr(wealthFor(data, index)),
        detail: data.bankrupt[index] ? undefined : `${moneyInr(data.money[index]!)} cash · ${SEAT_SIGNS[index]} · ${CITY_SPACES[data.positions[index]!]?.short}`,
        active: index === data.current,
        out: data.bankrupt[index],
        sign: <i className="seat-sign" style={{ background: SEAT_COLORS[index] }} aria-hidden="true">{SEAT_SIGNS[index]}</i>,
      })}
    >
      <SceneBoard
        ariaLabel={`3D City Maharaja board${data.dice ? `. Dice ${data.dice[0]} and ${data.dice[1]}` : ''}`}
        tableRadius={6.5}
        cameraPos={[0, 8.2, 7.8]}
        onUpdate={update}
        onTick={tick}
        updateKey={game.version}
        flat={<CityBoard game={game} />}
      />
    </GameStage>
  )
}
