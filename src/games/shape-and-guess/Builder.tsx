import { useEffect, useRef, useState } from 'react'
import Sculpture from './Sculpture'
import { COLOURS, GRID, KINDS, MAX_SHAPES, packShapes, place, shapeAt, SIZES, type Shape } from './shapes'

/** At most two messages a second reach the room. */
const SEND_MS = 500
const SYMBOLS = ['■', '●', '▮', '▲', '◮', '◯', '▬']
const CELLS = Array.from({ length: GRID * GRID }, (_, i) => ({ x: i % GRID, z: Math.floor(i / GRID) }))

type Props = {
  initial: Shape[]
  onSend: (scene: string) => void
}

/** The artist picks a height, then taps a square of the floor plan. */
export default function Builder({ initial, onSend }: Props) {
  const [history, setHistory] = useState<Shape[][]>([initial])
  const [kind, setKind] = useState(0)
  const [size, setSize] = useState(1)
  const [color, setColor] = useState(0)
  const [layer, setLayer] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [turns, setTurns] = useState(1)
  const shapes = history[history.length - 1]!

  const latest = useRef({ scene: packShapes(shapes), onSend })
  const sent = useRef(latest.current.scene)
  useEffect(() => {
    latest.current = { scene: packShapes(shapes), onSend }
  })
  useEffect(() => {
    const timer = window.setInterval(() => {
      const { scene, onSend: send } = latest.current
      if (scene === sent.current) return
      sent.current = scene
      send(scene)
    }, SEND_MS)
    return () => window.clearInterval(timer)
  }, [])

  const commit = (next: Shape[]) => {
    if (next !== shapes) setHistory([...history.slice(-30), next])
  }

  const tap = (x: number, z: number) => {
    if (erasing) {
      const found = shapeAt(shapes, x, layer, z)
      if (found) commit(shapes.filter((shape) => shape !== found))
    } else {
      commit(place(shapes, { kind, x, y: layer, z, size, color }))
    }
  }

  return (
    <div className="shape-builder">
      <Sculpture shapes={shapes} turns={turns} />
      <div className="shape-tools">
        <button type="button" className="button button-secondary" onClick={() => setTurns(turns + 1)}>Turn view</button>
        <button type="button" className="button button-secondary" aria-pressed={erasing} onClick={() => setErasing(!erasing)}>Erase</button>
        <button type="button" className="button button-secondary" disabled={history.length < 2} onClick={() => setHistory(history.slice(0, -1))}>Undo</button>
        <button type="button" className="button button-secondary" disabled={shapes.length === 0} onClick={() => commit([])}>Clear</button>
      </div>
      <div className="shape-tools" role="group" aria-label="Height">
        <button type="button" className="button button-secondary" disabled={layer === 0} onClick={() => setLayer(layer - 1)}>Lower</button>
        <strong aria-live="polite">Height {layer + 1} of {GRID}</strong>
        <button type="button" className="button button-secondary" disabled={layer === GRID - 1} onClick={() => setLayer(layer + 1)}>Higher</button>
      </div>
      <div className="shape-grid" role="group" aria-label="Floor plan, back row first">
        {CELLS.map(({ x, z }) => {
          const here = shapeAt(shapes, x, layer, z)
          const below = shapes.some((shape) => shape.x === x && shape.z === z && shape.y < layer)
          return (
            <button
              key={`${x}-${z}`}
              type="button"
              className={below ? 'has-below' : undefined}
              aria-label={`Row ${z + 1} column ${x + 1}: ${here ? `${COLOURS[here.color]![0]} ${KINDS[here.kind]}` : 'empty'}`}
              style={here ? { color: COLOURS[here.color]![1] } : undefined}
              onClick={() => tap(x, z)}
            >
              {here ? SYMBOLS[here.kind] : ''}
            </button>
          )
        })}
      </div>
      <div className="shape-tools" role="group" aria-label="Shape">
        {KINDS.map((name, i) => (
          <button
            key={name}
            type="button"
            className="button button-secondary"
            aria-pressed={kind === i}
            onClick={() => { setKind(i); setErasing(false) }}
          >
            <span aria-hidden="true">{SYMBOLS[i]}</span> {name}
          </button>
        ))}
      </div>
      <div className="shape-tools" role="group" aria-label="Size">
        {SIZES.map((name, i) => (
          <button key={name} type="button" className="button button-secondary" aria-pressed={size === i} onClick={() => setSize(i)}>
            {name}
          </button>
        ))}
      </div>
      <div className="shape-tools" role="group" aria-label="Colour">
        {COLOURS.map(([name, hex], i) => (
          <button
            key={name}
            type="button"
            className="shape-swatch"
            style={{ background: hex }}
            aria-label={name}
            aria-pressed={color === i}
            onClick={() => setColor(i)}
          />
        ))}
      </div>
      <p className="shape-count">{shapes.length} of {MAX_SHAPES} shapes used</p>
    </div>
  )
}
