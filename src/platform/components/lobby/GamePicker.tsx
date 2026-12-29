import {
  Check, CircleDot, Clock3, Dices, Gamepad2, Hash, LayoutGrid, Layers,
  Lightbulb, ListChecks, Palette, PenTool, Repeat, Scale, Spade, Target,
  Type, Users,
} from 'lucide-react'
import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { categories, games } from '../../../games/registry'
import type { GameEntry, GameIcon } from '../../../games/registry'
import { GameGuide } from './GameGuide'

const icons: Record<GameIcon, LucideIcon> = {
  lightbulb: Lightbulb,
  type: Type,
  'layout-grid': LayoutGrid,
  'pen-tool': PenTool,
  palette: Palette,
  repeat: Repeat,
  'list-checks': ListChecks,
  scale: Scale,
  hash: Hash,
  dices: Dices,
  'circle-dot': CircleDot,
  layers: Layers,
  spade: Spade,
  target: Target,
}

const promotedJpgArtwork = new Set([
  'yuno',
  'battleships',
  'doodle-dash',
  'word-rush',
  'four-in-a-row',
  'ludo-blitz',
  'make-21',
  'noughts-and-crosses',
  'snakes-and-ladders',
  'colour-clash',
  'simon-says',
  'quiz-show',
  'fib-finder',
  'bomb-pass',
  'hot-potato-meteor',
])

function GameArtwork({ game }: { game: GameEntry }) {
  const [source, setSource] = useState<'game' | 'category' | 'default'>('game')
  const artworkBase = `${import.meta.env.BASE_URL}game-art/`
  const gameFile = promotedJpgArtwork.has(game.id) ? `${game.id}.jpg` : `${game.id}.webp`
  const categoryFile = `default-${game.category.toLowerCase()}.svg`
  return <div className="game-artwork" aria-hidden="true">
    <img className="game-artwork-default" src={`${artworkBase}default.svg`} alt="" />
    {source !== 'default' && <img className="game-artwork-image"
      src={`${artworkBase}${source === 'game' ? gameFile : categoryFile}`} alt="" loading="lazy"
      onError={() => setSource((current) => current === 'game' ? 'category' : 'default')} />}
  </div>
}

function GameIconTile({ game }: { game: GameEntry }) {
  const [source, setSource] = useState<'game' | 'category' | 'built-in'>('game')
  const Icon = icons[game.icon]
  const iconBase = `${import.meta.env.BASE_URL}game-icons/`
  const filename = source === 'game' ? game.id : `default-${game.category.toLowerCase()}`
  return <span className="game-icon" aria-hidden="true">
    {source === 'built-in' ? <Icon /> : <img src={`${iconBase}${filename}.png`} alt=""
      onError={() => setSource((current) => current === 'game' ? 'category' : 'built-in')} />}
  </span>
}

type Props = {
  onSelect?: (gameId: string) => void
  selectedId?: string
  disabled?: boolean
  hideUpcomingDefault?: boolean
}

export function GamePicker({ onSelect, selectedId, disabled = false, hideUpcomingDefault = false }: Props) {
  const [category, setCategory] = useState('All')
  const [statusFilter, setStatusFilter] = useState<'all' | 'playable' | 'coming-soon'>(
    hideUpcomingDefault ? 'playable' : 'all',
  )
  const ordered = [...games].sort((left, right) => {
    const statusDiff = (left.status === 'playable' ? 0 : 1) - (right.status === 'playable' ? 0 : 1)
    if (statusDiff !== 0) return statusDiff
    if (left.category === 'Card' && right.category === 'Card') {
      const yunoDiff = Number(right.id === 'yuno') - Number(left.id === 'yuno')
      if (yunoDiff !== 0) return yunoDiff
    }
    return left.name.localeCompare(right.name)
  })
  const filtered = category === 'All' ? ordered : ordered.filter((game) => game.category === category)
  const visible = statusFilter === 'all'
    ? filtered
    : statusFilter === 'playable'
      ? filtered.filter((game) => game.status === 'playable')
      : filtered.filter((game) => game.status !== 'playable')
  const categoryPlayableCount = filtered.filter((game) => game.status === 'playable').length
  const categoryUpcomingCount = filtered.filter((game) => game.status !== 'playable').length
  const categoryOrder = (category === 'All'
    ? [...categories].sort((left, right) => {
        const leftHas = visible.some((g) => g.category === left && g.status === 'playable') ? 0 : 1
        const rightHas = visible.some((g) => g.category === right && g.status === 'playable') ? 0 : 1
        if (leftHas !== rightHas) return leftHas - rightHas
        return Number(right === 'Card') - Number(left === 'Card')
      })
    : [category]
  ).filter((categoryName) => visible.some((game) => game.category === categoryName))
  const playableCount = games.filter((game) => game.status === 'playable').length
  const toggleStatus = (next: 'playable' | 'coming-soon') =>
    setStatusFilter((current) => (current === next ? 'all' : next))
  return <section className="game-picker" id="games" aria-labelledby="games-heading">
    <div className="section-heading">
      <div><h2 id="games-heading">The game shelf</h2></div>
      <p>{playableCount === 1 ? 'One game is' : `${playableCount} games are`} ready to play. The rest are on their way.</p>
    </div>
    <div className="game-filters-bar" aria-label="Filter games">
      <div className="game-filters" role="group" aria-label="Filter by category">
        {['All', ...categories].map((name) => <button type="button" key={name}
          className={`filter-pill ${category === name ? 'filter-active' : ''}`}
          disabled={disabled} aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}
      </div>
      <div className="status-filter-group" role="group" aria-label="Filter by availability">
        <button type="button"
          className={`status-filter-btn is-ready ${statusFilter === 'playable' ? 'is-active' : ''}`}
          disabled={disabled} aria-pressed={statusFilter === 'playable'} onClick={() => toggleStatus('playable')}>
          <Check aria-hidden="true" />Playable now ({categoryPlayableCount})
        </button>
        <button type="button"
          className={`status-filter-btn is-soon ${statusFilter === 'coming-soon' ? 'is-active' : ''}`}
          disabled={disabled} aria-pressed={statusFilter === 'coming-soon'} onClick={() => toggleStatus('coming-soon')}>
          {statusFilter === 'coming-soon' && <Check aria-hidden="true" />}Coming soon ({categoryUpcomingCount})
        </button>
      </div>
    </div>
    <p className="filter-result" role="status">{visible.length} {visible.length === 1 ? 'game' : 'games'} shown.</p>
    {(() => {
      const renderCard = (game: GameEntry) => (
        <article className={`game-tile ${game.status === 'playable' ? 'game-tile-featured' : 'game-tile-coming-soon'}`}
          data-accent={game.accent} key={game.id}>
          <GameArtwork game={game} />
          <div className="tile-top">
            <GameIconTile game={game} />
            <span className={`badge ${game.status === 'playable' ? 'badge-ready' : ''}`}>
              {game.status === 'playable' ? 'PLAYABLE NOW' : 'COMING SOON'}
            </span>
          </div>
          <span className="game-category">{game.category}</span>
          <h4>{game.name}</h4>
          <p>{game.description}</p>
          <div className="tile-footer">
            <span><Users aria-hidden="true" />{game.players} players</span>
            {game.duration && <span><Clock3 aria-hidden="true" />{game.duration}</span>}
          </div>
          {game.status === 'playable' && (
            <div className="tile-actions">
              {onSelect && <button type="button" className="button button-secondary game-select"
                disabled={disabled} aria-pressed={selectedId === game.id} onClick={() => onSelect(game.id)}>
                {selectedId === game.id ? <Check aria-hidden="true" /> : <Gamepad2 aria-hidden="true" />}
                {selectedId === game.id ? 'Selected' : 'Select game'}
              </button>}
              <GameGuide gameId={game.id} />
            </div>
          )}
        </article>
      )
      return categoryOrder.map((categoryName) => {
        const items = visible.filter((game) => game.category === categoryName)
        const catPlayable = items.filter((g) => g.status === 'playable').length
        const catSoon = items.length - catPlayable
        return <div className="category" key={categoryName}>
          <div className="category-header-row">
            <h3>{categoryName}<span>{items.length}</span></h3>
            <div className="category-status-pills">
              {catPlayable > 0 && <span className="cat-pill is-ready"><Check aria-hidden="true" />{catPlayable} Playable now</span>}
              {catSoon > 0 && <span className="cat-pill is-soon">{catSoon} Coming soon</span>}
            </div>
          </div>
          <div className="game-grid">{items.map(renderCard)}</div>
        </div>
      })
    })()}
  </section>
}
