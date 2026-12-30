import { Clock3, Gamepad2, ShieldCheck, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { games } from '../../../games/registry'
import type { GameEntry } from '../../../games/registry'
import { GameGuide } from './GameGuide'

export type PlayerFilter = 'any' | '2' | '3-4' | '5-8' | '9-10'
export type TimeFilter = 'any' | '5' | '10' | '15+'

const playerOptions: ReadonlyArray<{ value: PlayerFilter; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: '2', label: '2' },
  { value: '3-4', label: '3–4' },
  { value: '5-8', label: '5–8' },
  { value: '9-10', label: '9–10' },
]

const timeOptions: ReadonlyArray<{ value: TimeFilter; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15+', label: '15–20 min' },
]

function parseRange(raw: string): [number, number] | null {
  const match = /^(\d+)(?:\s*[–-]\s*(\d+))?/.exec(raw.trim())
  if (!match) return null
  const min = Number(match[1])
  const max = match[2] ? Number(match[2]) : min
  return [min, max]
}

function hasKidsMode(game: GameEntry): boolean {
  return game.settings.some((setting) => setting.key === 'kidsMode' && setting.kind === 'boolean')
}

export function matchesGameFinder(
  game: GameEntry,
  players: PlayerFilter,
  time: TimeFilter,
  kidsOnly: boolean,
): boolean {
  if (game.status !== 'playable') return false
  if (kidsOnly && !hasKidsMode(game)) return false

  if (players !== 'any') {
    const gameRange = parseRange(game.players)
    const wanted = parseRange(players)
    if (!gameRange || !wanted) return false
    const overlaps = gameRange[0] <= wanted[1] && gameRange[1] >= wanted[0]
    if (!overlaps) return false
  }

  if (time !== 'any') {
    if (!game.duration) return false
    const durationRange = parseRange(game.duration)
    if (!durationRange) return false
    const [minMin, maxMin] = durationRange
    if (time === '5' && minMin > 5) return false
    if (time === '10' && !(minMin <= 10 && maxMin >= 10)) return false
    if (time === '15+' && maxMin < 15) return false
  }

  return true
}

export function QuickGameFinder() {
  const [players, setPlayers] = useState<PlayerFilter>('any')
  const [time, setTime] = useState<TimeFilter>('any')
  const [kidsOnly, setKidsOnly] = useState(false)

  const playableGames = useMemo(() => games.filter((game) => game.status === 'playable'), [])
  const matches = useMemo(
    () => playableGames.filter((game) => matchesGameFinder(game, players, time, kidsOnly)),
    [playableGames, players, time, kidsOnly],
  )
  const hasActiveFilter = players !== 'any' || time !== 'any' || kidsOnly
  const preview = matches.slice(0, 4)

  const reset = () => {
    setPlayers('any')
    setTime('any')
    setKidsOnly(false)
  }

  return <section className="quick-finder" aria-labelledby="finder-heading">
    <div className="quick-finder-head">
      <div>
        <h2 id="finder-heading">Not sure what to play?</h2>
        <p>Pick your group size and time for instant playable suggestions.</p>
      </div>
      {hasActiveFilter && (
        <button type="button" className="button button-quiet finder-reset" onClick={reset}>
          Clear filters
        </button>
      )}
    </div>

    <div className="quick-finder-controls">
      <div className="finder-group" role="group" aria-label="Number of players">
        <span className="finder-label"><Users aria-hidden="true" />Players</span>
        <div className="finder-pills">
          {playerOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              className={`finder-pill ${players === option.value ? 'is-active' : ''}`}
              aria-pressed={players === option.value}
              onClick={() => setPlayers(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="finder-group" role="group" aria-label="Round length">
        <span className="finder-label"><Clock3 aria-hidden="true" />Time</span>
        <div className="finder-pills">
          {timeOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              className={`finder-pill ${time === option.value ? 'is-active' : ''}`}
              aria-pressed={time === option.value}
              onClick={() => setTime(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="finder-group finder-group-kids">
        <button
          type="button"
          className={`finder-pill finder-kids-pill ${kidsOnly ? 'is-active' : ''}`}
          aria-pressed={kidsOnly}
          onClick={() => setKidsOnly((current) => !current)}
        >
          <ShieldCheck aria-hidden="true" />Kids mode available
        </button>
      </div>
    </div>

    <p className="finder-status" role="status">
      {matches.length === 0
        ? 'No playable games match that exact combo. Try widening players or time.'
        : `${matches.length} playable ${matches.length === 1 ? 'game matches' : 'games match'}.`}
    </p>

    {preview.length > 0 && (
      <div className="finder-results">
        {preview.map((game) => (
          <article className="finder-result-card" key={game.id}>
            <div className="finder-result-meta">
              <span className="game-category">{game.category}</span>
              <h3>{game.name}</h3>
              <p>{game.description}</p>
              <div className="finder-result-facts">
                <span><Users aria-hidden="true" />{game.players}</span>
                {game.duration && <span><Clock3 aria-hidden="true" />{game.duration}</span>}
              </div>
            </div>
            <div className="finder-result-actions">
              <GameGuide gameId={game.id} />
              <a className="button button-secondary finder-host-link" href="/host">
                <Gamepad2 aria-hidden="true" />Host
              </a>
            </div>
          </article>
        ))}
      </div>
    )}
  </section>
}
