import { betaAccessEnabled } from '../lib/supabase'

export function BetaPill() {
  if (!betaAccessEnabled()) return null
  return <span className="beta-pill" aria-label="Beta build">BETA</span>
}
