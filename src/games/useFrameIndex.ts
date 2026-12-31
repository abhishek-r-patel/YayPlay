import { useEffect, useState } from 'react'

/** Counts through the frames of a recorded movement; equals `length` once it has finished. */
export function useFrameIndex(key: number, length: number, frameMs: number): number {
  const [frame, setFrame] = useState({ key: -1, index: 0 })
  useEffect(() => {
    if (length === 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setFrame({ key, index: length })
      return
    }
    const start = Date.now()
    const timer = window.setInterval(() => {
      const index = Math.floor((Date.now() - start) / frameMs)
      setFrame({ key, index })
      if (index >= length) window.clearInterval(timer)
    }, frameMs)
    return () => window.clearInterval(timer)
  }, [key, length, frameMs])
  return frame.key === key ? Math.min(frame.index, length) : 0
}
