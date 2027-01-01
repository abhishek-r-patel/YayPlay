import { useEffect, useState } from 'react'
import { turnstileSiteKey } from '../../lib/captcha'
import { betaAccessEnabled, existingIdentity, forgetIdentity, identity } from '../../lib/supabase'

type IdentityState =
  | { phase: 'loading' }
  | { phase: 'ready'; userId: string }
  | { phase: 'beta-access' }
  | { phase: 'verify'; siteKey: string }
  | { phase: 'error'; message: string }

export function useIdentity() {
  const [state, setState] = useState<IdentityState>({ phase: 'loading' })
  const [token, setToken] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState(0)

  useEffect(() => {
    let active = true
    existingIdentity().then((userId) => {
      if (!active) return
      if (userId) setState({ phase: 'ready', userId })
      else if (betaAccessEnabled()) setState({ phase: 'beta-access' })
      else setState({ phase: 'verify', siteKey: turnstileSiteKey() })
    }).catch((error: unknown) => {
      if (active) setState({ phase: 'error', message: error instanceof Error ? error.message : 'Could not prepare the room.' })
    })
    return () => { active = false }
  }, [])

  async function establish(): Promise<string> {
    try {
      const userId = await identity(token ?? undefined)
      setState({ phase: 'ready', userId })
      return userId
    } catch (error) {
      setToken(null)
      setResetKey((value) => value + 1)
      throw error
    }
  }

  async function forget(): Promise<void> {
    await forgetIdentity()
    setToken(null)
    setResetKey((value) => value + 1)
    setState(betaAccessEnabled() ? { phase: 'beta-access' } : { phase: 'verify', siteKey: turnstileSiteKey() })
  }

  return { state, token, setToken, resetKey, establish, forget }
}
