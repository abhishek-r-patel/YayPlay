import { Gamepad2 } from 'lucide-react'
import { BetaPill } from './BetaPill'

export function Brand({ tagline, byline }: { tagline?: string; byline?: string }) {
  return <a className="brand" href="/">
    <span className="brand-mark"><Gamepad2 aria-hidden="true" /></span>
    <span className="brand-copy">
      <span className="brand-name">YayPlay<BetaPill /></span>
      {tagline && <span className="brand-tagline">{tagline}</span>}
      {byline && <span className="brand-byline">{byline}</span>}
    </span>
  </a>
}
