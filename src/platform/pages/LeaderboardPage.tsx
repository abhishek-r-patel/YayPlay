import { ArrowLeft, Trophy } from 'lucide-react'
import { ThemeControl } from '../components/ThemeControl'
import { BetaPill } from '../components/BetaPill'

export function LeaderboardPage() {
  return <main className="page leaderboard-page">
    <header className="masthead">
      <a className="brand" href="/"><span className="brand-mark">YP</span>YayPlay<BetaPill /></a>
      <div className="masthead-tools"><span className="soft-label">HALL OF FAME</span><ThemeControl /></div>
    </header>
    <section className="leaderboard-empty" aria-labelledby="leaderboard-title">
      <span className="leaderboard-trophy"><Trophy aria-hidden="true" /></span>
      <span className="eyebrow">THE GOOD GAMES GO DOWN IN HISTORY</span>
      <h1 id="leaderboard-title">Hall of Fame</h1>
      <p>Saved results are not connected in this visual preview yet. When they are, opted-in games will show up here.</p>
      <div className="actions">
        <a className="button button-primary" href="/host">Host a game</a>
        <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
      </div>
    </section>
  </main>
}
