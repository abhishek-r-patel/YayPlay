import { useCallback, useEffect, useState } from 'react'
import { getProfileSession } from '../../lib/profileAuth'
import { fetchProfileLinkAlias, linkProfileToRoom, unlinkProfileFromRoom } from '../../lib/profileLink'

type LinkState = { alias: string | null; signedIn: boolean }

export function ProfileLinkControl({ roomId }: { roomId: string }) {
  const [state, setState] = useState<LinkState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Stays hidden when the backend cannot link profiles (not configured or v14 not applied).
  const refresh = useCallback(async () => {
    try {
      const [alias, session] = await Promise.all([fetchProfileLinkAlias(roomId), getProfileSession()])
      setState({ alias, signedIn: Boolean(session) })
    } catch {
      setState(null)
    }
  }, [roomId])

  useEffect(() => {
    void refresh()
    // Players sign in on another tab and come back.
    const onReturn = () => void refresh()
    window.addEventListener('focus', onReturn)
    return () => window.removeEventListener('focus', onReturn)
  }, [refresh])

  const run = async (action: (id: string) => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action(roomId)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update your profile link.')
    } finally {
      setBusy(false)
    }
  }

  if (!state) return null
  return <section className="profile-link" aria-label="Save results to your profile">
    {state.alias !== null ? <>
      <p role="status">Saving your results to <strong>{state.alias}</strong>.</p>
      <button type="button" className="button button-secondary" disabled={busy}
        onClick={() => void run(unlinkProfileFromRoom)}>Stop saving</button>
    </> : state.signedIn ? <>
      <button type="button" className="button button-secondary" disabled={busy}
        onClick={() => void run(linkProfileToRoom)}>Save my results to my profile</button>
      <p className="field-help">Applies from this match on. If you joined the Hall of Fame, published matches also show your alias there.</p>
    </> : <p className="field-help">
      Want to keep your results? <a href="/profile" target="_blank" rel="noopener">Sign in to a profile</a>, then come back to this tab.
    </p>}
    {error && <p role="alert">{error} <a href="/profile" target="_blank" rel="noopener">Open profile</a></p>}
  </section>
}
