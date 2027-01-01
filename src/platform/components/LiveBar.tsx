import type { ReactNode } from 'react'
import { Brand } from './Brand'

/** The one slim bar above a running game on the host and TV screens. */
export function LiveBar({ roomCode, online, state, children }: {
  roomCode: string
  online: boolean
  state: string
  children: ReactNode
}) {
  return (
    <header className="live-bar">
      <Brand />
      <p className="live-room"><strong>ROOM {roomCode}</strong><span className={`live-state${online ? ' is-online' : ''}`} role="status">{state}</span></p>
      <div className="live-tools">{children}</div>
    </header>
  )
}
