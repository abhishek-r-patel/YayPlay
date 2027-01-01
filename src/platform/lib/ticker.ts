/**
 * A repeating timer that keeps its pace while the tab is hidden.
 *
 * Browsers slow ordinary timers in a hidden tab to about once a minute. That starved the host's
 * room updates whenever its tab was in the background, so phones thought the host had gone.
 * Timers inside a worker are not slowed. A phone that is locked still pauses everything.
 */

const WORKER_SCRIPT = `
const timers = new Map()
onmessage = ({ data: { id, ms } }) => {
  if (ms) timers.set(id, setInterval(() => postMessage(id), ms))
  else { clearInterval(timers.get(id)); timers.delete(id) }
}`

const callbacks = new Map<number, { run: () => void; ms: number; fallback: number | null }>()
let worker: Worker | null | undefined
let nextId = 1

function useOrdinaryTimers(): void {
  worker = null
  for (const entry of callbacks.values()) entry.fallback ??= window.setInterval(entry.run, entry.ms)
}

function sharedWorker(): Worker | null {
  if (worker !== undefined) return worker
  if (typeof Worker === 'undefined') return worker = null
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SCRIPT], { type: 'application/javascript' }))
    worker = new Worker(url)
    worker.onmessage = (event: MessageEvent<number>) => callbacks.get(event.data)?.run()
    worker.onerror = useOrdinaryTimers
  } catch {
    worker = null
  }
  return worker
}

/** Runs the callback every `ms` milliseconds and returns a function that stops it. */
export function startTicker(run: () => void, ms: number): () => void {
  const id = nextId++
  const shared = sharedWorker()
  callbacks.set(id, { run, ms, fallback: shared ? null : window.setInterval(run, ms) })
  shared?.postMessage({ id, ms })
  return () => {
    const entry = callbacks.get(id)
    if (!entry) return
    callbacks.delete(id)
    if (entry.fallback !== null) window.clearInterval(entry.fallback)
    worker?.postMessage({ id, ms: 0 })
  }
}
