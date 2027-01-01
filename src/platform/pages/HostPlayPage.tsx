import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Gamepad2 } from 'lucide-react'
import { GenericPhoneView } from '../../games/adapterViews'
import PhoneView from '../../games/yuno/PhoneView'
import { Brand } from '../components/Brand'
import { ThemeControl } from '../components/ThemeControl'
import { SeatRequests } from '../components/lobby/SeatRequests'
import { codelessReturnEnabled } from '../lib/clientRoom'
import {
  applyHostPlayMessage,
  applyHostPlayStale,
  initialHostPlayState,
  openHostPlayChannel,
  readHostPlayKey,
} from '../lib/hostPlayBridge'
import type { HostPlayMessage, HostPlayViewState } from '../lib/hostPlayBridge'

export function HostPlayPage({ roomCode }: { roomCode: string }) {
  const code = roomCode.toUpperCase()
  const [playKey] = useState(() => readHostPlayKey(window.location.hash))
  const channelRef = useRef<BroadcastChannel | null>(null)
  const [view, setView] = useState<HostPlayViewState>(initialHostPlayState)
  const [unsupported, setUnsupported] = useState(false)

  useEffect(() => {
    if (!playKey) return
    const ch = openHostPlayChannel(code, playKey)
    if (!ch) {
      setUnsupported(true)
      return
    }
    channelRef.current = ch
    const handleMessage = (event: MessageEvent<HostPlayMessage>) => {
      const msg = event.data
      if (!msg || typeof msg !== 'object') return
      setView((current) => {
        const result = applyHostPlayMessage(current, msg, code, Date.now())
        if (result.requestSnapshot) {
          ch.postMessage({ type: 'hello' } satisfies HostPlayMessage)
        }
        return result.state
      })
    }
    ch.addEventListener('message', handleMessage)
    ch.postMessage({ type: 'hello' } satisfies HostPlayMessage)

    const staleTimer = window.setInterval(() => {
      setView((current) => applyHostPlayStale(current, Date.now()))
    }, 1500)

    return () => {
      window.clearInterval(staleTimer)
      ch.removeEventListener('message', handleMessage)
      ch.close()
      channelRef.current = null
    }
  }, [code, playKey])

  const sendAction = (msg: HostPlayMessage) => {
    setView((current) => ({ ...current, error: null }))
    channelRef.current?.postMessage(msg)
  }

  const { snapshot, error, closed } = view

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
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setView((current) => ({ ...current, error: null }))}
          >
            Dismiss
          </button>
        </div>
      )}
      {codelessReturnEnabled() && !closed && snapshot && <>
        {view.seatRequestNotice && <p className="notice" role="alert">{view.seatRequestNotice}</p>}
        <SeatRequests claims={view.seatRequests} busy={view.seatRequestBusy || !snapshot.connected}
          onAnswer={(claimId, allow) => sendAction({ type: 'seat-answer', roomCode: code, claimId, allow })} />
      </>}
      {!playKey ? (
        <section className="phone-room">
          <Gamepad2 aria-hidden="true" />
          <h1>Open this from the host page</h1>
          <p>For privacy, use <strong>Open player tab</strong> on the host page for room <strong>{code}</strong>.</p>
          <a className="button button-primary" href="/host"><ArrowLeft aria-hidden="true" />Back to host</a>
        </section>
      ) : unsupported ? (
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
          <p>The host is just running the game. Join as a player from the host page to use this tab.</p>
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
