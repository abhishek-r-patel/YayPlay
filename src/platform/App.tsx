import { useEffect, useRef } from 'react'
import { ArrowLeft, Gamepad2, LogIn, Monitor, Tv } from 'lucide-react'
import gameNight from './game-night.jpg'
import { FullscreenButton } from './components/FullscreenButton'
import { ThemeControl } from './components/ThemeControl'
import { Brand } from './components/Brand'
import { GamePicker } from './components/lobby/GamePicker'
import { DisplayPage } from './pages/DisplayPage'
import { HostPage } from './pages/HostPage'
import { JoinPage } from './pages/JoinPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { LegalPage } from './pages/LegalPage'
import { ProfilePage } from './pages/ProfilePage'

const routeTitles = {
  home: 'YayPlay | game night, anywhere',
  host: 'Host a game | YayPlay',
  join: 'Join a game | YayPlay',
  display: 'Show dashboard | YayPlay',
  leaderboard: 'Hall of Fame | YayPlay',
  profile: 'Profile | YayPlay',
  privacy: 'Privacy Policy | YayPlay',
  terms: 'Terms of Use | YayPlay',
  notFound: 'Page not found | YayPlay',
}

function Landing() {
  const choices = useRef<HTMLDivElement>(null)
  const dashboard = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    if (!window.location.hash && document.activeElement === document.body) {
      dashboard.current?.focus({ preventScroll: true })
    }
  }, [])
  const moveFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    const links = [...(choices.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])]
    const index = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (index < 0 || links.length < 2) return
    const vertical = Math.abs(links[0]!.getBoundingClientRect().top - links[1]!.getBoundingClientRect().top) > 1
    if (vertical !== (event.key === 'ArrowUp' || event.key === 'ArrowDown')) return
    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
    links[(index + direction + links.length) % links.length]?.focus()
    event.preventDefault()
  }
  return <main className="page landing-page">
    <header className="site-header">
      <Brand tagline="Good Games. Great Company. Your Kind of Night." />
      <nav aria-label="Primary">
        <a className="nav-games" href="#games">Games</a>
        <a className="nav-how" href="#how-it-works">How to play</a>
        <a className="nav-hall" href="/leaderboard">Hall of Fame</a>
      </nav>
      <div className="header-utilities">
        <FullscreenButton />
        <ThemeControl />
      </div>
    </header>
    <section className="arcade-launcher" aria-labelledby="launcher-title">
      <div className="launcher-copy">
        <h1 id="launcher-title">Bring everyone<br />to the game</h1>
        <p>Play online party games together. Host from your device, then invite friends by code or QR. yUno is playable now; more games are coming.</p>
        <div className="launcher-choices" ref={choices} onKeyDown={moveFocus} aria-label="Choose how to play">
          <a ref={dashboard} className="launcher-choice launcher-choice-primary" href="/display">
            <Monitor aria-hidden="true" /><span><strong>Show dashboard</strong><small>Connect an existing room</small></span>
          </a>
          <a className="launcher-choice" href="/host">
            <Gamepad2 aria-hidden="true" /><span><strong>Host a game</strong><small>Create a room</small></span>
          </a>
          <a className="launcher-choice" href="/join">
            <LogIn aria-hidden="true" /><span><strong>Join a game</strong><small>Play or watch</small></span>
          </a>
        </div>
        <div className="launcher-facts">
          <span>Join by code or QR</span><span>No account needed</span><span>Internet required</span>
        </div>
        <a className="launcher-how-link" href="#how-it-works">How to play</a>
      </div>
      <img className="launcher-art" src={gameNight} alt="" width="1152" height="768" />
    </section>
    <GamePicker />
    <section className="how-section" id="how-it-works" aria-labelledby="how-heading">
      <div className="section-heading">
        <div><h2 id="how-heading">Everyone’s in, just like that</h2></div>
        <p>Works for the couch crew and friends joining from somewhere else.</p>
      </div>
      <div className="steps-grid">
        <article className="step-card"><span className="step-number">01</span><Tv aria-hidden="true" /><h3>Choose your host</h3><p>One person hosts from a phone, tablet, laptop or TV.</p></article>
        <article className="step-card"><span className="step-number">02</span><LogIn aria-hidden="true" /><h3>Phones join the room</h3><p>Scan the QR code or enter the room code.</p></article>
        <article className="step-card"><span className="step-number">03</span><Gamepad2 aria-hidden="true" /><h3>Let the games begin</h3><p>Choose an available game and start together, with no account to create.</p></article>
      </div>
    </section>
    <footer className="site-footer">
      <div className="footer-brand"><Brand byline="by Abhishek Patel" /></div>
      <a className="footer-support" href="https://buymeacoffee.com/abhishek.patel">Buy me a coffee</a>
      <nav className="footer-links" aria-label="Footer">
        <a href="/leaderboard">Hall of Fame</a>
        <a href="/profile">Profile</a>
        <a href="/privacy">Privacy Policy</a>
        <a href="/terms">Terms</a>
      </nav>
    </footer>
  </main>
}

function NotFound() {
  return <main className="page">
    <header className="masthead"><Brand /><ThemeControl /></header>
    <section className="unavailable">
      <h1>Page not found</h1>
      <p>That page does not exist.</p>
      <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to home</a>
    </section>
  </main>
}

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const joinMatch = /^\/join\/([^/]+)$/.exec(path)
  const title = path === '/'
    ? routeTitles.home
    : path === '/host'
      ? routeTitles.host
      : path === '/join' || joinMatch
        ? routeTitles.join
        : path === '/display'
          ? routeTitles.display
          : path === '/leaderboard'
            ? routeTitles.leaderboard
            : path === '/profile'
              ? routeTitles.profile
            : path === '/privacy'
              ? routeTitles.privacy
              : path === '/terms'
                ? routeTitles.terms
                : routeTitles.notFound

  useEffect(() => {
    document.title = title
  }, [title])

  if (path === '/') return <Landing />
  if (path === '/host') return <HostPage />
  if (path === '/join') return <JoinPage initialCode="" />
  if (path === '/display') return <DisplayPage />
  if (path === '/leaderboard') return <LeaderboardPage />
  if (path === '/profile') return <ProfilePage />
  if (path === '/privacy') return <LegalPage kind="privacy" />
  if (path === '/terms') return <LegalPage kind="terms" />
  if (joinMatch) return <JoinPage initialCode={joinMatch[1]!} />
  return <NotFound />
}
