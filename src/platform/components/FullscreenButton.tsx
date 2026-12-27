import { Maximize2, Minimize2 } from 'lucide-react'
import { useEffect, useState } from 'react'

type FullscreenDocument = Document & { fullscreenElement: Element | null }

export function FullscreenButton() {
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [supported, setSupported] = useState(false)

  useEffect(() => {
    const documentWithFullscreen = document as FullscreenDocument
    setSupported(document.documentElement.requestFullscreen !== undefined && document.exitFullscreen !== undefined)
    setActive(documentWithFullscreen.fullscreenElement !== null)
    const update = () => {
      setActive(documentWithFullscreen.fullscreenElement !== null)
      setError(null)
    }
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  if (!supported) return null

  const toggle = async () => {
    setError(null)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setError('Full screen was not available. You can keep using this page normally.')
    }
  }

  return <span className="fullscreen-control">
    <button type="button" className="button button-quiet" onClick={() => void toggle()}>
      {active ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
      <span>{active ? 'Exit full screen' : 'Full screen'}</span>
    </button>
    {error && <span className="fullscreen-error" role="status">{error}</span>}
  </span>
}
