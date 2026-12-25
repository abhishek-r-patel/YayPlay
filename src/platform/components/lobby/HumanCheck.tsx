import { useEffect, useRef, useState } from 'react'
import { loadTurnstile } from '../../lib/captcha'
import type { TurnstileApi } from '../../lib/captcha'

type Props = {
  siteKey: string
  resetKey: number
  onChange: (token: string | null) => void
}

export function HumanCheck({ siteKey, resetKey, onChange }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const callback = useRef(onChange)
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  callback.current = onChange

  useEffect(() => {
    let active = true
    loadTurnstile().then((api) => {
      if (!active || !container.current) return
      const id = api.render(container.current, {
        sitekey: siteKey,
        callback: (token) => { setError(null); callback.current(token) },
        'expired-callback': () => { callback.current(null); setError('Verification expired. Please try again.') },
        'error-callback': () => { callback.current(null); setError('Verification failed. Please try again.') },
      })
      widget.current = { api, id }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Human verification failed.')
    })
    return () => {
      active = false
      if (widget.current) widget.current.api.remove(widget.current.id)
      widget.current = null
    }
  }, [siteKey, attempt])

  useEffect(() => {
    if (resetKey > 0 && widget.current) {
      callback.current(null)
      widget.current.api.reset(widget.current.id)
    }
  }, [resetKey])

  return <div>
    <div ref={container} aria-label="Human verification" />
    {error && <><p role="alert">{error}</p><button type="button" onClick={() => {
      callback.current(null)
      setError(null)
      setAttempt((value) => value + 1)
    }}>Retry verification</button></>}
  </div>
}
