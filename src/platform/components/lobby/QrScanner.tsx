import { useEffect, useRef, useState } from 'react'
import type { IScannerControls } from '@zxing/browser'
import { X } from 'lucide-react'
import { parseRoomQr } from '../../lib/roomCode'

type Props = {
  disabled: boolean
  onScan: (code: string) => void
  parse?: typeof parseRoomQr
  buttonLabel?: string
  invalidMessage?: string
}

type Phase = 'idle' | 'starting' | 'scanning' | 'error'

export function QrScanner({
  disabled,
  onScan,
  parse = parseRoomQr,
  buttonLabel = 'Join via QR Code',
  invalidMessage = 'This is not a valid room QR code. Try again or enter the code.',
}: Props) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [message, setMessage] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const scanButton = useRef<HTMLButtonElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const controls = useRef<IScannerControls | null>(null)
  const attempt = useRef(0)
  const active = useRef(false)

  const release = (callbackControls?: IScannerControls) => {
    attempt.current += 1
    active.current = false
    const currentControls = controls.current ?? callbackControls
    controls.current = null
    currentControls?.stop()
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    if (video.current) video.current.srcObject = null
  }

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && active.current) {
        release()
        setMessage('Camera stopped because this page is no longer visible. Try scanning again.')
        setPhase('error')
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      release()
    }
  }, [])

  useEffect(() => {
    if (disabled && active.current) {
      release()
      setMessage('')
      setPhase('idle')
    }
  }, [disabled])

  const cancel = () => {
    release()
    setMessage('')
    setPhase('idle')
    requestAnimationFrame(() => scanButton.current?.focus())
  }

  const start = async () => {
    if (active.current || disabled) return
    setMessage('')
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMessage('Camera scanning needs HTTPS and a supported browser. Enter the room code instead.')
      setPhase('error')
      return
    }
    active.current = true
    const currentAttempt = ++attempt.current
    setPhase('starting')

    try {
      const camera = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } })
      if (attempt.current !== currentAttempt) {
        camera.getTracks().forEach((track) => track.stop())
        return
      }
      stream.current = camera
      camera.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (attempt.current !== currentAttempt) return
        release()
        setMessage('Camera stopped unexpectedly. Try scanning again or enter the room code.')
        setPhase('error')
      }, { once: true }))
      const [{ BrowserQRCodeReader }, { NotFoundException, ChecksumException, FormatException }] = await Promise.all([
        import('@zxing/browser'),
        import('@zxing/library'),
      ])
      if (attempt.current !== currentAttempt) return
      if (!video.current) throw new Error('Camera preview is unavailable.')

      const reader = new BrowserQRCodeReader()
      const scanner = await reader.decodeFromStream(camera, video.current, (result, error, callbackControls) => {
        if (attempt.current !== currentAttempt) return
        if (result) {
          const parsed = parse(result.getText(), window.location.origin)
          if ('error' in parsed) {
            setMessage(parsed.error === 'different-origin'
              ? 'This QR code uses a different app address. Open the same address as the host or enter the code.'
              : invalidMessage)
            return
          }
          release(callbackControls)
          setMessage('')
          setPhase('idle')
          onScan(parsed.code)
          requestAnimationFrame(() => scanButton.current?.focus())
        } else if (error && !(error instanceof NotFoundException) &&
          !(error instanceof ChecksumException) && !(error instanceof FormatException)) {
          release(callbackControls)
          setMessage('QR scanning stopped unexpectedly. Try again or enter the room code.')
          setPhase('error')
        }
      })
      if (attempt.current !== currentAttempt) {
        scanner.stop()
        return
      }
      controls.current = scanner
      setPhase('scanning')
    } catch (error) {
      if (attempt.current !== currentAttempt) return
      release()
      const name = error instanceof Error ? error.name : ''
      setMessage(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Camera permission was denied. Allow camera access or enter the room code.'
        : name === 'NotFoundError'
          ? 'No camera was found. Enter the room code instead.'
          : 'Could not start the camera or QR scanner. Try again or enter the room code.')
      setPhase('error')
    }
  }

  const scanning = phase === 'starting' || phase === 'scanning'
  return <div className="qr-scanner">
    <div className="qr-scanner-choice">
      <span className="field-help">or</span>
      <button ref={scanButton} type="button" className="qr-scanner-link" disabled={disabled || scanning} onClick={() => void start()}>
        {buttonLabel}
      </button>
    </div>
    <video ref={video} className="qr-scanner-preview" aria-label="Camera preview" autoPlay muted playsInline hidden={!scanning} />
    {scanning && <>
      <p role="status">{phase === 'starting' ? 'Starting camera…' : 'Point your camera at the room QR code.'}</p>
      <button type="button" className="button button-secondary" onClick={cancel}><X aria-hidden="true" />Cancel scan</button>
    </>}
    {message && <p role="alert">{message}</p>}
  </div>
}
