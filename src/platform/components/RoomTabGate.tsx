import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { RoomRole } from '../lib/deviceStorage'
import { readDeviceValue, saveDeviceValue } from '../lib/deviceStorage'
import { Brand } from './Brand'

type Phase = 'checking' | 'active' | 'blocked' | 'waiting' | 'unsupported'
type TabMessage = { type: 'probe' | 'candidate' | 'owner' | 'takeover' | 'released'; id: string; target?: string }

/** Lock a role, not just a room: the remembered identity has only one seat per browser. */
export function RoomTabGate({ role, children }: { role: RoomRole; children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('checking')
  const takeOver = useRef<() => void>(() => {})

  useEffect(() => {
    let stopped = false
    let owner = false
    let acquiring = false
    let release: (() => void) | null = null
    let election: ReturnType<typeof setTimeout> | null = null
    const pendingLock = new AbortController()
    const id = crypto.randomUUID()
    const name = `yayplay.tab.${role}`
    const locks = navigator.locks
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name)
    const post = (message: TabMessage) => channel?.postMessage(message)
    const stopOwner = () => {
      owner = false
      // Unmount first: host timers and all player actions stop before the lock changes hands.
      flushSync(() => setPhase('blocked'))
      release?.()
      release = null
    }
    const acquire = () => {
      if (stopped || acquiring || owner) return
      acquiring = true
      if (locks) {
        election = setTimeout(() => { if (!stopped && !owner) setPhase('blocked') }, 250)
        void locks.request(name, { signal: pendingLock.signal }, async () => {
          acquiring = false
          if (stopped) return
          if (election) clearTimeout(election)
          owner = true
          setPhase('active')
          post({ type: 'owner', id })
          await new Promise<void>((resolve) => { release = resolve })
        }).catch((error: unknown) => {
          acquiring = false
          if (pendingLock.signal.aborted) return
          console.error('YayPlay could not acquire the tab lock.', error)
          if (!stopped) setPhase('unsupported')
        })
      } else if (channel) {
        post({ type: 'probe', id })
        post({ type: 'candidate', id })
        election = setTimeout(() => {
          acquiring = false
          if (stopped) return
          owner = true
          setPhase('active')
          post({ type: 'owner', id })
        }, 250)
      } else {
        acquiring = false
        setPhase('unsupported')
      }
    }
    channel?.addEventListener('message', (event: MessageEvent<TabMessage>) => {
      const message = event.data
      if (!message || typeof message !== 'object' || typeof message.id !== 'string' || message.id === id || stopped) return
      if (message.type === 'takeover' && owner) {
        stopOwner()
        // The receiving tab already has a queued Web Locks request.
        post({ type: 'released', id, target: message.id })
      } else if (message.type === 'released' && message.target === id) {
        if (owner || acquiring) return
        if (!locks) acquire()
      } else if (message.type === 'probe' && owner) {
        post({ type: 'owner', id })
      } else if (!locks && message.type === 'candidate' && acquiring && message.id < id) {
        if (election) clearTimeout(election)
        acquiring = false
        setPhase('blocked')
      } else if (!locks && message.type === 'owner') {
        if (owner && message.id > id) { post({ type: 'owner', id }); return }
        if (election) clearTimeout(election)
        acquiring = false
        if (owner) stopOwner()
        else setPhase('blocked')
      }
    })
    takeOver.current = () => {
      setPhase('waiting')
      // If the other tab has closed, acquire immediately; otherwise ask it to stop.
      acquire()
      post({ type: 'takeover', id })
    }
    acquire()
    return () => {
      stopped = true
      pendingLock.abort()
      if (election) clearTimeout(election)
      release?.()
      channel?.close()
    }
  }, [role])

  useEffect(() => {
    if (phase !== 'active') return
    const touch = () => {
      if (document.visibilityState === 'hidden') return
      const keys = [`yayplay.auth.${role}`, role === 'host' ? 'yayplay.hostRoom'
        : role === 'player' ? 'yayplay.participant' : 'yayplay.displayRoom']
      try {
        for (const key of keys) {
          const value = readDeviceValue(key)
          if (value !== null) saveDeviceValue(key, value)
        }
      } catch {
        console.warn('YayPlay could not renew this device session.')
      }
    }
    const timer = setInterval(touch, 60_000)
    return () => clearInterval(timer)
  }, [phase, role])

  if (phase === 'active') return children
  return <main className="page phone-page">
    <header className="masthead"><Brand /></header>
    <section className="room-setup">
      <h1>{phase === 'unsupported' ? 'This browser cannot safely share tabs'
        : phase === 'checking' ? 'Checking this device…' : 'Already open in another tab'}</h1>
      <p role="status">{phase === 'unsupported' ? 'Use a browser with Web Locks or BroadcastChannel, such as current Chrome or Safari.'
        : phase === 'waiting' ? 'Waiting for the other tab to stop. If it is asleep, open it first, then try again.'
        : 'Only one tab can run this screen. Your host, player and TV screens can each use their own tab.'}</p>
      {(phase === 'blocked' || phase === 'waiting') && <button type="button" className="button button-primary"
        onClick={() => takeOver.current()}>Use this tab instead</button>}
    </section>
  </main>
}
