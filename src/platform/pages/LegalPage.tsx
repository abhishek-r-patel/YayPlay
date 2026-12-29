import { ArrowLeft, FileText, Shield } from 'lucide-react'
import { Brand } from '../components/Brand'
import { ThemeControl } from '../components/ThemeControl'

export type LegalKind = 'privacy' | 'terms'

export function LegalPage({ kind }: { kind: LegalKind }) {
  const isPrivacy = kind === 'privacy'
  return <main className="page legal-page">
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><ThemeControl /></div>
    </header>
    <article className="legal-content" aria-labelledby="legal-title">
      <span className="eyebrow">
        {isPrivacy ? <Shield aria-hidden="true" /> : <FileText aria-hidden="true" />}
        {' '}{isPrivacy ? 'PRIVACY' : 'TERMS'}
      </span>
      <h1 id="legal-title">{isPrivacy ? 'Privacy Policy' : 'Terms of Use'}</h1>
      <p className="legal-updated">Last updated: December 29, 2026</p>

      {isPrivacy ? <>
        <section>
          <h2>What YayPlay stores</h2>
          <p>YayPlay is a free-tier hobby party-game platform with no user accounts or third-party tracking analytics. When you host, join, or connect a shared display, your browser creates a temporary anonymous session stored only in that browser tab (<code>sessionStorage</code>) so you can reconnect during a match.</p>
        </section>
        <section>
          <h2>Rooms, names, and hands</h2>
          <p>Room codes, display names, chosen avatar colors/icons, and room standings live in our Supabase database only while the room is active. Room leases expire after five minutes without host renewal, and expired room data is removed by scheduled cleanup. Private card hands are sent only over authorized private channels and are not stored in the database.</p>
        </section>
        <section>
          <h2>Browser preferences</h2>
          <p>Your Light/Dark theme, sound mute toggle, and optional remembered guest nickname/avatar are stored locally in your browser (<code>localStorage</code>) and never leave your device to identify you across rooms. You can clear them at any time.</p>
        </section>
        <section>
          <h2>Inactive session cleanup</h2>
          <p>Anonymous identities that are no longer tied to any room are eligible for automated cleanup after 30 days of inactivity. Public deployments use Cloudflare Turnstile to help prevent automated abuse.</p>
        </section>
        <section>
          <h2>Shared displays &amp; trusted host</h2>
          <p>The host browser coordinates the live game and sees all hands in memory. Never share a room code publicly unless you want anyone with that code to request admission.</p>
        </section>
      </> : <>
        <section>
          <h2>Hobby service, no warranty</h2>
          <p>YayPlay is an independent, free hobby project provided &ldquo;as is&rdquo; with no uptime guarantee. Free-tier database and Realtime quotas may occasionally pause the service or limit concurrent rooms.</p>
        </section>
        <section>
          <h2>Acceptable play</h2>
          <p>Please choose respectful nicknames and do not attempt to disrupt rooms, bypass room access controls, or automate traffic against the service. Hosts may end a room and create a new code at any time.</p>
        </section>
        <section>
          <h2>Devices and internet</h2>
          <p>YayPlay requires an active internet connection. Because the host browser owns live game state, refreshing or closing the host page may interrupt or end an active game.</p>
        </section>
        <section>
          <h2>Changes</h2>
          <p>These terms and privacy notes may be updated as YayPlay evolves (for example, if optional profiles or additional games are introduced). Continued use indicates acceptance of the latest version.</p>
        </section>
      </>}

      <div className="legal-actions">
        <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
      </div>
    </article>
  </main>
}
