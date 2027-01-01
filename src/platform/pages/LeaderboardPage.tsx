import { useEffect, useState } from 'react'
import { ArrowLeft, Trophy, User } from 'lucide-react'
import { ThemeControl } from '../components/ThemeControl'
import { Brand } from '../components/Brand'
import { PlayerAvatar } from '../components/lobby/PlayerAvatar'
import { fetchHallOfFame } from '../lib/profileHistory'
import type { HallOfFameSnapshot } from '../lib/profileHistory'

export function LeaderboardPage() {
  const [snapshot, setSnapshot] = useState<HallOfFameSnapshot>({ status: 'empty' })
  useEffect(() => {
    let active = true
    void fetchHallOfFame().then((result) => {
      if (active) setSnapshot(result)
    }).catch(() => {
      if (active) {
        setSnapshot({
          status: 'unavailable',
          message: 'Saved results are not connected in this preview. Opted-in games will appear here.',
        })
      }
    })
    return () => { active = false }
  }, [])

  return <main className="page leaderboard-page">
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><span className="soft-label">HALL OF FAME</span><ThemeControl /></div>
    </header>
    {snapshot.status === 'ready' ? (
      <section className="hof-shell" aria-labelledby="leaderboard-title">
        <div className="hof-header">
          <h1 id="leaderboard-title">Hall of Fame</h1>
          <p>Opted-in published matches only. Guest-only matches, room codes, and hands never appear here.</p>
        </div>
        <div className="hof-summary">
          <div className="hof-stat">
            <span>Published games</span>
            <strong>{snapshot.totalPublishedGames}</strong>
          </div>
          <div className="hof-stat">
            <span>Ranked players</span>
            <strong>{snapshot.leaders.length}</strong>
          </div>
        </div>
        <section className="hof-section" aria-label="Top standings">
          <h2>Standings</h2>
          <ol className="hof-list">
            {snapshot.leaders.map((entry) => {
              const rank = 1 + snapshot.leaders.filter((other) => other.wins > entry.wins).length
              return (
                <li key={entry.id}>
                  <span className={`result-rank rank-${rank}`}>{rank}</span>
                  <PlayerAvatar avatarId={entry.avatarId} color={entry.color} name={entry.alias} />
                  <div>
                    <strong>{entry.alias}</strong>
                    <small>{entry.gameId}</small>
                  </div>
                  <span className="hof-wins">{entry.wins} {entry.wins === 1 ? 'win' : 'wins'}</span>
                </li>
              )
            })}
          </ol>
        </section>
        <div className="actions">
          <a className="button button-primary" href="/host">Start a game night</a>
          <a className="button button-secondary" href="/profile"><User aria-hidden="true" />Optional profile</a>
        </div>
      </section>
    ) : (
      <section className="leaderboard-empty" aria-labelledby="leaderboard-title">
        <span className="leaderboard-trophy"><Trophy aria-hidden="true" /></span>
        <h1 id="leaderboard-title">Hall of Fame</h1>
        <p>{snapshot.status === 'unavailable'
          ? snapshot.message
          : 'Saved results are coming soon. Opted-in games will appear here.'}</p>
        <div className="actions">
          <a className="button button-primary" href="/host">Start a game night</a>
          <a className="button button-secondary" href="/profile"><User aria-hidden="true" />Optional profile</a>
          <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
        </div>
      </section>
    )}
  </main>
}
