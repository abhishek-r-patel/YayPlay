import { useEffect, useState } from 'react'

/** Whole seconds left, counted on this device from when the value arrived. */
export function useSecondsLeft(remainingMs: number): number {
  const [clock, setClock] = useState({ from: remainingMs, left: remainingMs })
  useEffect(() => {
    const start = Date.now()
    const timer = window.setInterval(() => {
      setClock({ from: remainingMs, left: Math.max(0, remainingMs - (Date.now() - start)) })
    }, 200)
    return () => window.clearInterval(timer)
  }, [remainingMs])
  return Math.ceil((clock.from === remainingMs ? clock.left : remainingMs) / 1000)
}
