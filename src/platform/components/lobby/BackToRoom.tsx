import { useState } from 'react'
import { readParticipant } from '../../lib/clientRoom'
import type { Participant } from '../../lib/clientRoom'

export function BackToRoom() {
  const [saved] = useState<Participant | null>(() => {
    try { return readParticipant() } catch {
      console.warn('YayPlay could not read the saved player seat.')
      return null
    }
  })
  if (!saved) return null
  return <section className="notice">
    <a className="button button-primary" href={`/join/${saved.roomCode}`}>Back to room {saved.roomCode} as {saved.name}</a>
    <a className="button button-secondary" href="/join?new=1">Not you?</a>
  </section>
}
