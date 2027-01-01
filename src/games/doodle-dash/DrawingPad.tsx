import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  applyOps, COLOURS, encodePoints, GRID_HEIGHT, GRID_WIDTH, inkUsed, MAX_INK, WIDTHS,
  type DrawOp, type Stroke,
} from './drawing'
import { Eraser, Undo2 } from 'lucide-react'
import { Fit } from '../layout'
import Sketch from './Sketch'

/** At most two messages a second reach the room. */
const SEND_MS = 500
const MIN_STEP = 3

type Props = {
  initial: Stroke[]
  onSend: (ops: DrawOp[]) => void
}

export default function DrawingPad({ initial, onSend }: Props) {
  // The artist's phone keeps its own copy, so lines appear at once.
  const [strokes, setStrokes] = useState(initial)
  const [color, setColor] = useState(0)
  const [width, setWidth] = useState(1)
  const pending = useRef<DrawOp[]>([])
  const points = useRef<number[]>([])
  const current = useRef<{ id: number; last: [number, number] } | null>(null)
  const send = useRef(onSend)

  const takePoints = () => {
    if (!current.current || points.current.length === 0) return
    pending.current.push({ op: 'line', id: current.current.id, color, width, points: encodePoints(points.current) })
    points.current = []
  }
  const flush = useRef(() => {})

  useEffect(() => {
    send.current = onSend
    flush.current = () => {
      takePoints()
      if (pending.current.length === 0) return
      send.current(pending.current)
      pending.current = []
    }
  })
  useEffect(() => {
    const timer = window.setInterval(() => flush.current(), SEND_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [])

  const position = (event: PointerEvent<HTMLDivElement>): [number, number] => {
    const box = event.currentTarget.getBoundingClientRect()
    const scale = (value: number, size: number, max: number) =>
      Math.min(max - 1, Math.max(0, Math.round((value / size) * max)))
    return [scale(event.clientX - box.left, box.width, GRID_WIDTH), scale(event.clientY - box.top, box.height, GRID_HEIGHT)]
  }

  const add = (at: [number, number]) => {
    const stroke = current.current!
    stroke.last = at
    points.current.push(...at)
    const op: DrawOp = { op: 'line', id: stroke.id, color, width, points: encodePoints(at) }
    setStrokes((value) => applyOps(value, [op]))
  }

  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    takePoints()
    current.current = { id: Math.floor(Math.random() * 1e9), last: [0, 0] }
    add(position(event))
  }

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!current.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const at = position(event)
    const [x, y] = current.current.last
    if (Math.hypot(at[0] - x, at[1] - y) >= MIN_STEP) add(at)
  }

  const up = () => {
    takePoints()
    current.current = null
  }

  const edit = (op: 'undo' | 'clear') => {
    up()
    pending.current.push({ op })
    setStrokes((value) => applyOps(value, [{ op }]))
  }

  const left = Math.max(0, Math.round((1 - inkUsed(strokes) / MAX_INK) * 100))

  return (
    <>
      <div className="pad-board"><Fit ratio={GRID_WIDTH / GRID_HEIGHT}>
        <div className="doodle-surface" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <Sketch strokes={strokes} />
        </div>
      </Fit></div>
      <div className="pad-controls">
      <div className="doodle-tools" role="group" aria-label="Colour">
        {COLOURS.map(([name, hex], i) => (
          <button
            key={name}
            type="button"
            className="doodle-swatch"
            style={{ background: hex }}
            aria-label={name}
            aria-pressed={color === i}
            onClick={() => { up(); setColor(i) }}
          />
        ))}
      </div>
      <div className="doodle-tools" role="group" aria-label="Line width">
        {WIDTHS.map(([name], i) => (
          <button
            key={name}
            type="button"
            className="button button-secondary"
            aria-pressed={width === i}
            onClick={() => { up(); setWidth(i) }}
          >
            {name}
          </button>
        ))}
        <button type="button" className="button button-secondary" onClick={() => edit('undo')}><Undo2 aria-hidden="true" />Undo</button>
        <button type="button" className="button button-secondary" onClick={() => edit('clear')}><Eraser aria-hidden="true" />Clear</button>
      </div>
      <p className="doodle-ink">Ink left {left}%</p>
      </div>
    </>
  )
}
