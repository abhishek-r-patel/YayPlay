import { ArrowLeft, LogIn, Tv } from 'lucide-react'
import { GamePicker } from './components/lobby/GamePicker'
import { HostPage } from './pages/HostPage'
import { JoinPage } from './pages/JoinPage'

function Landing() {
  return <main className="page">
    <header className="masthead">
      <a className="brand" href="/">YayPlay</a>
      <span className="soft-label">GAME NIGHT, ANYWHERE</span>
    </header>
    <div className="notice" role="status">
      YayPlay is in development. Room connections require the configured test service.
    </div>
    <section className="hero">
      <span className="eyebrow">YOUR PEOPLE. YOUR PARTY.</span>
      <h1>Big screen.<br /><em>Bigger fun.</em></h1>
      <p>Bring everyone together for game night, whether they are on the sofa or across the city.</p>
      <div className="actions">
        <a className="button button-primary" href="/host"><Tv aria-hidden="true" />Host on TV</a>
        <a className="button button-secondary" href="/join"><LogIn aria-hidden="true" />Join with Code</a>
      </div>
      <p className="hero-note">Everyone needs internet. No login required to play.</p>
    </section>
    <GamePicker />
  </main>
}

function NotFound() {
  return <main className="page">
    <header className="masthead"><a className="brand" href="/">YayPlay</a></header>
    <section className="unavailable">
      <span className="eyebrow">COMING TOGETHER</span>
      <h1>Page not found</h1>
      <p>That page does not exist.</p>
      <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to home</a>
    </section>
  </main>
}

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  if (path === '/') return <Landing />
  if (path === '/host') return <HostPage />
  if (path === '/join') return <JoinPage initialCode="" />
  const match = /^\/join\/([^/]+)$/.exec(path)
  if (match) return <JoinPage initialCode={match[1]!} />
  return <NotFound />
}
