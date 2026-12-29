import { useEffect } from 'react'

type WakeLockSentinelLike = {
  released?: boolean
  release: () => Promise<void>
}

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>
  }
}

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return
    const nav = navigator as NavigatorWithWakeLock
    if (!nav.wakeLock?.request) return

    let disposed = false
    let sentinel: WakeLockSentinelLike | null = null

    const acquire = async () => {
      if (disposed || document.visibilityState !== 'visible') return
      try {
        const lock = await nav.wakeLock!.request('screen')
        if (disposed) {
          await lock.release().catch(() => undefined)
          return
        }
        sentinel = lock
      } catch {
        // Unsupported, denied, or low-battery mode — safely ignore.
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void acquire()
      }
    }

    void acquire()
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (sentinel) {
        void sentinel.release().catch(() => undefined)
        sentinel = null
      }
    }
  }, [active])
}
