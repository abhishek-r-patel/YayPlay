import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Gamepad2 } from 'lucide-react'
import { GenericPhoneView } from '../../games/adapterViews'
import PhoneView from '../../games/yuno/PhoneView'
import { Brand } from '../components/Brand'
import { ThemeControl } from '../components/ThemeControl'
import { HOST_PLAY_STALE_MS, openHostPlayChannel } from '../lib/hostPlayBridge'
import type { HostPlayMessage, HostPlaySnapshot } from '../lib/hostPlayBridge'

export function HostPlayPage({ roomCode }: { roomCode: string }) {
  const code = roomCode.toUpperCase()
  const channelRef = useRef<BroadcastChannel | null>(null)
  const lastSeenRef = useRef<number>(0)
  const hasSnapshotRef = useRef(false)
  const [snapshot, setSnapshot] = useState<HostPlaySnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [closed, setClosed] = useState(false)
  const [unsupported, setUnsupported] = useState(false)

  useEffect(() => {
    const ch = openHostPlayChannel(code)
    if (!ch) {
      setUnsupported(true)
      return
    }
    channelRef.current = ch
    const handleMessage = (event: MessageEvent<HostPlayMessage>) => {
      const msg = event.data
      if (msg?.type === 'state' && msg.snapshot.roomCode.toUpperCase() === code) {
        lastSeenRef.current = Date.now()
        hasSnapshotRef.current = true
        setClosed(false)
        setSnapshot(msg.snapshot)
        if (msg.snapshot.lastError) setError(msg.snapshot.lastError)
      } else if (msg?.type === 'heartbeat' && msg.roomCode.toUpperCase() === code) {
        lastSeenRef.current = Date.now()
        setClosed(false)
        if (!hasSnapshotRef.current) {
          ch.postMessage({ type: 'hello' } satisfies HostPlayMessage)
        }
      } else if (msg?.type === 'error' && msg.roomCode.toUpperCase() === code) {
        lastSeenRef.current = Date.now()
        setError(msg.message)
      } else if (msg?.type === 'closed' && msg.roomCode.toUpperCase() === code) {
        hasSnapshotRef.current = false
        setClosed(true)
        setSnapshot(null)
        setError(null)
      }
    }
    ch.addEventListener('message', handleMessage)
    ch.postMessage({ type: 'hello' } satisfies HostPlayMessage)

    const staleTimer = window.setInterval(() => {
      if (lastSeenRef.current > 0 && Date.now() - lastSeenRef.current > HOST_PLAY_STALE_MS) {
        hasSnapshotRef.current = false
        setClosed(true)
        setSnapshot(null)
      }
    }, 1500)

    return () => {
      window.clearInterval(staleTimer)
      ch.removeEventListener('message', handleMessage)
      ch.close()
      channelRef.current = null
    }
  }, [code])

  const sendAction = (msg: HostPlayMessage) => {
    setError(null)
    channelRef.current?.postMessage(msg)
  }

  return (
    <main className="page phone-page host-play-page">
      <header className="masthead">
        <Brand />
        <div className="masthead-tools">
          <span className="soft-label">HOST PLAYER · {code}</span>
          <ThemeControl />
        </div>
      </header>
      {error && (
        <div className="notice" role="alert">
          <p>{error}</p>
          <button type="button" className="button button-secondary" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}
      {unsupported ? (
        <section className="notice" role="alert">
          <p>This browser does not support BroadcastChannel for same-browser player tabs.</p>
          <a className="button button-secondary" href="/host"><ArrowLeft aria-hidden="true" />Back to host</a>
        </section>
      ) : closed ? (
        <section className="phone-room">
          <Gamepad2 aria-hidden="true" />
          <h1>Host tab disconnected</h1>
          <p>The host tab for room <strong>{code}</strong> was closed or ended the room. Reopen the host tab or return to <strong>/host</strong>.</p>
          <div className="confirm-dialog-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => channelRef.current?.postMessage({ type: 'hello' } satisfies HostPlayMessage)}
            >
              Reconnect
            </button>
            <a className="button button-primary" href="/host"><ArrowLeft aria-hidden="true" />Back to host</a>
          </div>
        </section>
      ) : !snapshot ? (
        <section className="phone-room">
          <Gamepad2 aria-hidden="true" />
          <h1>Waiting for host tab…</h1>
          <p>Keep the <strong>/host</strong> tab open for room <strong>{code}</strong>. Your private controller will appear here automatically.</p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => channelRef.current?.postMessage({ type: 'hello' } satisfies HostPlayMessage)}
          >
            Reconnect to host tab
          </button>
        </section>
      ) : !snapshot.localPlayerId ? (
        <section className="phone-room">
          <h1>Not seated as a player</h1>
          <p>This room is currently in Host-only mode. Join as a player from the host lobby to use this tab.</p>
        </section>
      ) : snapshot.genericGame ? (
        <div className="phone-live-shell">
          <GenericPhoneView
            game={snapshot.genericGame}
            privateState={snapshot.genericLocalPrivate ?? null}
            playerId={snapshot.localPlayerId}
            disabled={snapshot.localPending || !snapshot.connected}
            onAction={(payload) => sendAction({ type: 'action-generic', payload })}
          />
        </div>
      ) : snapshot.game ? (
        <div className="phone-live-shell">
          <PhoneView
            game={snapshot.game}
            hand={snapshot.localHand}
            playerId={snapshot.localPlayerId}
            connected={snapshot.connected}
            pending={snapshot.localPending}
            onAction={(action) => sendAction({ type: 'action-yuno', action })}
          />
        </div>
      ) : (
        <section className="phone-room">
          <Gamepad2 aria-hidden="true" />
          <h1>Connected to room {code}</h1>
          <p role="status">Waiting for the host tab to start a game…</p>
        </section>
      )}
    </main>
  )
}
