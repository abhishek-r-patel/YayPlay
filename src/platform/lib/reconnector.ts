import { useEffect, useRef, useState } from 'react'

/** Time for the Realtime library to repair the link by itself before a full reconnect. */
export const RECONNECT_GRACE_MS = 12_000
const WAKE_GRACE_MS = 3_000
const RETRY_MS = [3_000, 6_000, 12_000, 20_000, 30_000]

/** Keeps trying to reconnect, more slowly after each failure, and never gives up by itself. */
export class Reconnector {
  private timer: ReturnType<typeof setTimeout> | null = null
  private healthy = true
  private running = false
  private failures = 0
  private again = false

  /** `attempt` resolves to true when connected again or when there is nothing left to retry. */
  constructor(private readonly attempt: () => Promise<boolean>) {}

  report(healthy: boolean): void {
    // A half-open connection can look healthy, so only the attempt itself decides while it runs.
    if (this.running || this.healthy === healthy) return
    this.healthy = healthy
    if (healthy) this.stop()
    else this.plan(RECONNECT_GRACE_MS)
  }

  /** The screen came back or the network returned, so do not sit out a long wait. */
  wake(): void {
    if (!this.healthy) this.plan(WAKE_GRACE_MS)
  }

  /** The link cannot repair itself, so skip the grace period. */
  now(): void {
    this.healthy = false
    if (this.running) this.again = true
    else this.plan(0)
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
    this.healthy = true
    this.failures = 0
    this.again = false
  }

  private plan(delay: number): void {
    if (this.running) return
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.run(), delay)
  }

  private async run(): Promise<void> {
    this.timer = null
    if (this.healthy || this.running) return
    this.running = true
    this.again = false
    let done = false
    try {
      done = await this.attempt()
    } catch {
      done = false
    }
    this.running = false
    if (done && !this.again) this.stop()
    else if (!this.healthy) this.plan(RETRY_MS[Math.min(this.failures++, RETRY_MS.length - 1)]!)
  }
}

/** A reconnector for a page. `nudge` runs whenever the screen wakes or the network returns. */
export function useReconnector(attempt: () => Promise<boolean>, nudge: () => void): Reconnector {
  const latest = useRef({ attempt, nudge })
  latest.current = { attempt, nudge }
  const [reconnector] = useState(() => new Reconnector(() => latest.current.attempt()))
  useEffect(() => {
    const wake = () => {
      if (document.visibilityState !== 'visible') return
      latest.current.nudge()
      reconnector.wake()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    window.addEventListener('pageshow', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      window.removeEventListener('pageshow', wake)
      reconnector.stop()
    }
  }, [reconnector])
  return reconnector
}
