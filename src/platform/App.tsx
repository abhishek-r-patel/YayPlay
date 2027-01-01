import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Gamepad2, Lock, LogIn, Monitor, ShieldCheck, Trophy, Tv, UserCheck } from 'lucide-react'
import gameNight from './game-night.jpg'
import { games } from '../games/registry'
import { FullscreenButton } from './components/FullscreenButton'
import { ThemeControl } from './components/ThemeControl'
import { Brand } from './components/Brand'
import { GamePicker } from './components/lobby/GamePicker'
import { QuickGameFinder } from './components/lobby/QuickGameFinder'
import { DisplayPage } from './pages/DisplayPage'
import { HostPage } from './pages/HostPage'
import { HostPlayPage } from './pages/HostPlayPage'
import { JoinPage } from './pages/JoinPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { LegalPage } from './pages/LegalPage'
import { ProfilePage } from './pages/ProfilePage'
import { RoomTabGate } from './components/RoomTabGate'
import { BackToRoom } from './components/lobby/BackToRoom'

const routeTitles = {
  home: 'YayPlay | Free browser party games, no download or account',
  host: 'Start a game night | YayPlay',
  hostPlay: 'Host controller | YayPlay',
  join: 'Join a game | YayPlay',
  display: 'Use this as the TV screen | YayPlay',
  leaderboard: 'Hall of Fame | YayPlay',
  profile: 'Profile | YayPlay',
  privacy: 'Privacy Policy | YayPlay',
  terms: 'Terms of Use | YayPlay',
  notFound: 'Page not found | YayPlay',
}

function Landing() {
  const choices = useRef<HTMLDivElement>(null)
  // A phone is nearly always a controller; anything larger is more likely the TV.
  const [onPhone] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const playableCount = games.filter((game) => game.status === 'playable').length

  useEffect(() => {
    if (!window.location.hash && document.activeElement === document.body) {
      choices.current?.querySelector('a')?.focus({ preventScroll: true })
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
  const join = <a key="join" className={`launcher-choice${onPhone ? ' launcher-choice-primary' : ''}`} href="/join">
    <LogIn aria-hidden="true" /><span><strong>Join a game</strong><small>Enter a code or scan QR</small></span>
  </a>
  return <main className="page landing-page">
    <header className="site-header">
      <Brand tagline="Browser party games. No apps. No accounts." />
      <nav aria-label="Primary">
        <a className="nav-games" href="#games">Games</a>
        <a className="nav-how" href="#how-it-works">How it works</a>
        <a className="nav-hall" href="/leaderboard">Hall of Fame</a>
      </nav>
      <div className="header-utilities">
        <FullscreenButton />
        <ThemeControl />
      </div>
    </header>
    <section className="arcade-launcher" aria-labelledby="launcher-title">
      <div className="launcher-copy">
        <h1 id="launcher-title">Your crew.<br />Your game night.</h1>
        <p>Play {playableCount} party, card, board, and word games with friends on the couch or in another city. Host from any phone, tablet, laptop, or TV, and everyone else joins with a 6-character code or QR.</p>
        <BackToRoom />
        <div className="launcher-choices" ref={choices} onKeyDown={moveFocus} aria-label="Choose how to play">
          {onPhone && join}
          <a className={`launcher-choice${onPhone ? '' : ' launcher-choice-primary'}`} href="/display">
            <Monitor aria-hidden="true" /><span><strong>Use this as the TV screen</strong><small>Show the game to the room</small></span>
          </a>
          <a className="launcher-choice" href="/host">
            <Gamepad2 aria-hidden="true" /><span><strong>Start a game night</strong><small>Make a room and pick a game</small></span>
          </a>
          {!onPhone && join}
        </div>
        <div className="launcher-facts">
          <span>Free to play</span>
          <span>{playableCount} games ready now</span>
          <span>2–10 players</span>
          <span>No account needed</span>
        </div>
        <a className="launcher-how-link" href="#how-it-works">How it works</a>
      </div>
      <img className="launcher-art" src={gameNight} alt="" width="1152" height="768" />
    </section>
    <GamePicker hideUpcomingDefault />
    <QuickGameFinder />
    <section className="how-section" id="how-it-works" aria-labelledby="how-heading">
      <div className="section-heading">
        <div><h2 id="how-heading">No app store. No passwords. No extra console.</h2></div>
        <p>Works for everyone in the living room, and the friend joining from miles away.</p>
      </div>
      <div className="steps-grid">
        <article className="step-card"><span className="step-number">01</span><Tv aria-hidden="true" /><h3>Pick a screen to host</h3><p>Open a room from your phone, tablet, laptop, or TV. Want to join in too? Choose Run it and play so you don’t need a second device.</p></article>
        <article className="step-card"><span className="step-number">02</span><LogIn aria-hidden="true" /><h3>Share one code or QR</h3><p>Friends scan the QR code or type the 6-character room code. They join to play or just watch in their browser, with no account to create.</p></article>
        <article className="step-card"><span className="step-number">03</span><Gamepad2 aria-hidden="true" /><h3>Play privately, share the table</h3><p>Each player gets their own controls and private hand on their phone. Keep the public board on the host device or put it on a separate TV.</p></article>
      </div>
    </section>
    <section className="trust-section" aria-label="How YayPlay works for groups">
      <div className="trust-grid">
        <article className="trust-card"><Lock aria-hidden="true" /><h3>Private hands stay private</h3><p>Card hands and buzzers live on each player’s own phone.</p></article>
        <article className="trust-card"><ShieldCheck aria-hidden="true" /><h3>Kid-friendly options</h3><p>Kids mode is built into Quiz Show, Colour Clash, Fib Finder, Word Rush, and Category Crunch.</p></article>
        <article className="trust-card"><Trophy aria-hidden="true" /><h3>Keep score all night</h3><p>Room standings carry across rematches until the room closes.</p></article>
        <article className="trust-card"><UserCheck aria-hidden="true" /><h3>Optional profiles</h3><p>Guests never need to sign up. Link a profile later only if you want match history or the Hall of Fame.</p></article>
      </div>
    </section>
    <section className="closing-cta" aria-labelledby="closing-heading">
      <h2 id="closing-heading">Everyone’s already holding a phone.</h2>
      <p>Turn them into controllers, free in the browser.</p>
      <div className="closing-cta-actions">
        <a className="button button-primary" href="/host"><Gamepad2 aria-hidden="true" />Start a game night</a>
        <a className="button button-secondary" href="/join"><LogIn aria-hidden="true" />Join with a code</a>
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
  const hostPlayMatch = /^\/host\/play\/([^/]+)$/.exec(path)
  const title = path === '/'
    ? routeTitles.home
    : path === '/host'
      ? routeTitles.host
      : hostPlayMatch
        ? routeTitles.hostPlay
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
  if (path === '/host') return <RoomTabGate role="host"><HostPage /></RoomTabGate>
  if (hostPlayMatch) return <HostPlayPage roomCode={hostPlayMatch[1]!} />
  if (path === '/join') return <RoomTabGate role="player"><JoinPage initialCode="" /></RoomTabGate>
  if (path === '/display') return <RoomTabGate role="display"><DisplayPage /></RoomTabGate>
  if (path === '/leaderboard') return <LeaderboardPage />
  if (path === '/profile') return <ProfilePage />
  if (path === '/privacy') return <LegalPage kind="privacy" />
  if (path === '/terms') return <LegalPage kind="terms" />
  if (joinMatch) return <RoomTabGate role="player"><JoinPage initialCode={joinMatch[1]!} /></RoomTabGate>
  return <NotFound />
}
