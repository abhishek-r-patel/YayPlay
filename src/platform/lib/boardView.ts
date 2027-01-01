import { useSyncExternalStore } from 'react'

const KEY = 'yayplay.view'

/** '2d-auto' means this screen was too slow for 3D; the other two were picked by a person. */
export type BoardView = '3d' | '2d' | '2d-auto'

const listeners = new Set<() => void>()
// Kept here too, so the choice still works for this visit when storage is blocked.
let current: BoardView | null | undefined

export function readBoardView(): BoardView | null {
  if (current !== undefined) return current
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    // Storage blocked: start in 3D.
  }
  current = saved === '3d' || saved === '2d' || saved === '2d-auto' ? saved : null
  return current
}

export function saveBoardView(view: BoardView): void {
  current = view
  try {
    localStorage.setItem(KEY, view)
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
  listeners.forEach((listener) => listener())
}

function listen(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useBoardView(): BoardView | null {
  return useSyncExternalStore(listen, readBoardView, () => null)
}

/** Switches a struggling screen to the flat board, unless someone asked for 3D. */
export function reportSlowDrawing(): void {
  if (readBoardView() === null) saveBoardView('2d-auto')
}

const WARM_UP_MS = 2_500
const WINDOW_MS = 3_000
const SLOW_FPS = 20
const MAX_STALLS = 3

/** Call once per drawn frame; runs onSlow when drawing stays slow for a few seconds. */
export function slowFrameWatch(onSlow: () => void): (now: number) => void {
  let startAt: number | null = null
  let last = 0
  let frames = 0
  let stalls = 0
  return (now) => {
    // One long gap means the page was hidden, which says nothing about the screen's speed. Several in a row mean it is very slow.
    const stalled = last > 0 && now - last > 1_500
    stalls = stalled ? stalls + 1 : 0
    if (stalls === MAX_STALLS) {
      stalls = 0
      onSlow()
    }
    if (startAt === null || stalled) {
      startAt = now + WARM_UP_MS
      frames = 0
    }
    last = now
    if (now < startAt) return
    frames += 1
    if (now - startAt < WINDOW_MS) return
    if (frames / ((now - startAt) / 1000) < SLOW_FPS) onSlow()
    startAt = now
    frames = 0
  }
}
