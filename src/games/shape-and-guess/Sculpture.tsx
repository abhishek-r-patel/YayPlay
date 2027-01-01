import * as THREE from 'three'
import { SceneBoard } from '../../platform/components/three/SceneBoard'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import { COLOURS, GRID, KINDS, type Shape } from './shapes'

const CELL = 0.6
const SCALE = [0.6, 1, 1.7]

function geometry(kind: number, size: number): THREE.BufferGeometry {
  const s = CELL * SCALE[size]!
  switch (KINDS[kind]) {
    case 'ball': return new THREE.SphereGeometry(s / 2, 20, 16)
    case 'cylinder': return new THREE.CylinderGeometry(s / 2, s / 2, s, 20)
    case 'cone': return new THREE.ConeGeometry(s / 2, s, 20)
    // Turned so its sides line up with the grid.
    case 'pyramid': return new THREE.ConeGeometry(s * 0.7, s, 4).rotateY(Math.PI / 4)
    case 'ring': return new THREE.TorusGeometry(s * 0.36, s * 0.14, 12, 24)
    case 'plate': return new THREE.BoxGeometry(s, s * 0.2, s)
    default: return new THREE.BoxGeometry(s, s, s)
  }
}

const height = (shape: Shape) => (KINDS[shape.kind] === 'plate' ? 0.2 : 1) * CELL * SCALE[shape.size]!

/** Flat silhouettes for devices without 3D: the view from the front and from above. */
function FlatView({ shapes, from }: { shapes: Shape[]; from: 'front' | 'above' }) {
  const ordered = [...shapes].sort((a, b) => (from === 'front' ? a.z - b.z : a.y - b.y))
  return (
    <figure>
      <svg viewBox="-0.5 -0.5 9 9" role="img" aria-label={`Sculpture seen from ${from === 'front' ? 'the front' : 'above'}`}>
        {ordered.map((shape, i) => {
          const s = SCALE[shape.size]!
          const cx = shape.x + 0.5
          const cy = from === 'front' ? GRID - 0.5 - shape.y : shape.z + 0.5
          const kind = KINDS[shape.kind]!
          const paint = { fill: COLOURS[shape.color]![1], stroke: '#1f1b16', strokeWidth: 0.05 }
          const tall = from === 'front' && kind === 'plate' ? s * 0.2 : s
          if (kind === 'ball' || (from === 'above' && (kind === 'cylinder' || kind === 'cone'))) {
            return <circle key={i} cx={cx} cy={cy} r={s / 2} {...paint} />
          }
          if (kind === 'ring') {
            return <circle key={i} cx={cx} cy={cy} r={s * 0.36} fill="none" stroke={paint.fill} strokeWidth={s * 0.28} />
          }
          if (from === 'front' && (kind === 'cone' || kind === 'pyramid')) {
            return <polygon key={i} points={`${cx},${cy - s / 2} ${cx + s / 2},${cy + s / 2} ${cx - s / 2},${cy + s / 2}`} {...paint} />
          }
          return <rect key={i} x={cx - s / 2} y={cy - tall / 2} width={s} height={tall} {...paint} />
        })}
      </svg>
      <figcaption>{from === 'front' ? 'Front' : 'Top'}</figcaption>
    </figure>
  )
}

type Props = {
  shapes: Shape[]
  /** Turns slowly on its own; otherwise it shows the given number of eighth turns. */
  spin?: boolean
  turns?: number
  /** Whether to offer the 3D/2D switch. */
  toggle?: boolean
}

export default function Sculpture({ shapes, spin = false, turns = 1, toggle = true }: Props) {
  const update = ({ content }: SceneContext) => {
    content.clear()
    if (!spin) content.rotation.y = (turns * Math.PI) / 4
    for (const shape of shapes) {
      const mesh = new THREE.Mesh(
        geometry(shape.kind, shape.size),
        new THREE.MeshStandardMaterial({ color: COLOURS[shape.color]![1], roughness: 0.55 }),
      )
      mesh.position.set(
        (shape.x - (GRID - 1) / 2) * CELL,
        shape.y * CELL + height(shape) / 2,
        (shape.z - (GRID - 1) / 2) * CELL,
      )
      mesh.castShadow = true
      mesh.receiveShadow = true
      content.add(mesh)
    }
  }

  return (
    <SceneBoard
      toggle={toggle}
      flat={(
        <div className="shape-flat">
          <FlatView shapes={shapes} from="front" />
          <FlatView shapes={shapes} from="above" />
        </div>
      )}
      ariaLabel={`3D sculpture of ${shapes.length} ${shapes.length === 1 ? 'shape' : 'shapes'}`}
      tableRadius={3.6}
      cameraPos={[0, 6, 8]}
      onUpdate={update}
      onTick={spin ? ({ content }, dt) => { content.rotation.y += dt * 0.4 } : undefined}
      updateKey={`${turns}:${shapes.map((s) => `${s.kind}${s.x}${s.y}${s.z}${s.size}${s.color}`).join()}`}
    />
  )
}
