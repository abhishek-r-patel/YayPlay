import { useEffect, useState } from 'react'

const COLORS = ['#0fa695', '#d9a441', '#d4474d', '#f3ece0', '#1f5796', '#e2b13c']

type Piece = {
  id: number
  left: number
  color: string
  delay: number
  drift: number
  rotate: number
  size: number
}

export function ConfettiBurst({
  active,
  kind = 'win',
  burstKey,
}: {
  active: boolean
  kind?: 'win' | 'spark'
  burstKey?: string | number
}) {
  const [pieces, setPieces] = useState<Piece[]>([])

  useEffect(() => {
    if (!active) {
      setPieces([])
      return
    }
    const reduced = typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setPieces([])
      return
    }
    const count = kind === 'win' ? 42 : 18
    const next: Piece[] = Array.from({ length: count }, (_, i) => ({
      id: i,
      left: 8 + Math.random() * 84,
      color: COLORS[i % COLORS.length]!,
      delay: Math.random() * 0.45,
      drift: (Math.random() - 0.5) * 140,
      rotate: 180 + Math.random() * 540,
      size: kind === 'win' ? 8 + Math.random() * 6 : 6 + Math.random() * 5,
    }))
    setPieces(next)
    const timer = window.setTimeout(() => setPieces([]), 2400)
    return () => window.clearTimeout(timer)
  }, [active, kind, burstKey])

  if (pieces.length === 0) return null

  return (
    <div className="yp-confetti-layer" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={`${burstKey ?? 'b'}-${p.id}`}
          className="yp-confetti-piece"
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size * 0.62}px`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            ['--drift' as string]: `${p.drift}px`,
            ['--rot' as string]: `${p.rotate}deg`,
          }}
        />
      ))}
    </div>
  )
}
